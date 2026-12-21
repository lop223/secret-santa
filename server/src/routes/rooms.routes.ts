import { Router } from 'express';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { getAuthorizedRoom, requireRoomAdmin } from '../middleware/requireRoomAdmin.js';
import { addParticipantSchema, createRoomSchema } from '../schemas/room.schema.js';
import { assignSecretSanta } from '../services/draw.service.js';
import { emailService } from '../services/email.service.js';

export const roomsRouter = Router();

// Безпечний набір полів учасника: personalToken та assignedToId ніколи не віддаються в адмін-API
const publicParticipantSelect = {
  id: true,
  name: true,
  email: true,
  wishlist: true,
  createdAt: true,
} as const;

// 1. Створення кімнати
roomsRouter.post('/', async (req, res) => {
  const parsed = createRoomSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(
      400,
      'Помилка валідації даних кімнати',
      parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    );
  }

  const room = await prisma.room.create({
    data: {
      name: parsed.data.name,
      budget: parsed.data.budget,
    },
    select: {
      id: true,
      name: true,
      budget: true,
      isDrawn: true,
      adminToken: true,
      createdAt: true,
    },
  });

  res.status(201).json(room);
});

// 2. Отримання кімнати та списку учасників (без секретних полів розподілу)
roomsRouter.get('/:id', requireRoomAdmin, async (_req, res) => {
  const authorizedRoom = getAuthorizedRoom(res);

  const room = await prisma.room.findUniqueOrThrow({
    where: { id: authorizedRoom.id },
    select: {
      id: true,
      name: true,
      budget: true,
      isDrawn: true,
      createdAt: true,
      participants: {
        select: publicParticipantSelect,
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  res.json(room);
});

// 3. Додавання учасника до кімнати
roomsRouter.post('/:id/participants', requireRoomAdmin, async (req, res) => {
  const room = getAuthorizedRoom(res);

  if (room.isDrawn) {
    throw new AppError(409, 'Неможливо додати учасника після проведення розподілу');
  }

  const parsed = addParticipantSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(
      400,
      'Помилка валідації даних учасника',
      parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    );
  }

  const existing = await prisma.participant.findUnique({
    where: {
      roomId_email: {
        roomId: room.id,
        email: parsed.data.email,
      },
    },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(409, 'Учасник із таким email вже доданий до цієї кімнати');
  }

  const participant = await prisma.participant.create({
    data: {
      roomId: room.id,
      name: parsed.data.name,
      email: parsed.data.email,
      wishlist: parsed.data.wishlist,
    },
    select: publicParticipantSelect,
  });

  res.status(201).json(participant);
});

// 4. Видалення учасника до розподілу
roomsRouter.delete('/:id/participants/:participantId', requireRoomAdmin, async (req, res) => {
  const room = getAuthorizedRoom(res);

  if (room.isDrawn) {
    throw new AppError(409, 'Неможливо видалити учасника після проведення розподілу');
  }

  const { participantId } = req.params;

  const participant = await prisma.participant.findFirst({
    where: {
      id: participantId,
      roomId: room.id,
    },
    select: { id: true },
  });

  if (!participant) {
    throw new AppError(404, 'Учасника не знайдено');
  }

  await prisma.participant.delete({
    where: { id: participant.id },
  });

  res.status(204).send();
});

//
roomsRouter.post('/:id/draw', requireRoomAdmin, async (_req, res) => {
  const authorizedRoom = getAuthorizedRoom(res);
  if (authorizedRoom.isDrawn) {
    throw new AppError(409, 'Розподіл у цій кімнаті вже проведено');
  }

  const { pairs } = await prisma.$transaction(async (tx) => {
    // Атомарно встановлюємо isDrawn = true, щоб уникнути race condition при подвійному кліку
    const locked = await tx.room.updateMany({
      where: { id: authorizedRoom.id, isDrawn: false },
      data: { isDrawn: true },
    });

    if (locked.count === 0) {
      throw new AppError(409, 'Розподіл у цій кімнаті вже проведено');
    }

    const participants = await tx.participant.findMany({
      where: { roomId: authorizedRoom.id },
      orderBy: { createdAt: 'asc' },
    });

    // Якщо учасників < 3, DrawError відкотить транзакцію (isDrawn залишиться false)
    const generatedPairs = assignSecretSanta(participants);

    for (const { giver, receiver } of generatedPairs) {
      await tx.participant.update({
        where: { id: giver.id },
        data: { assignedToId: receiver.id },
      });
    }

    return { pairs: generatedPairs };
  });

  // Відправляємо листи після успішного коміту в БД; збій одного листа не ламає процес
  const emailResults = await Promise.allSettled(
    pairs.map(({ giver, receiver }) =>
      emailService.sendSantaAssignment({
        roomName: authorizedRoom.name,
        budget: authorizedRoom.budget,
        giverName: giver.name,
        giverEmail: giver.email,
        receiverName: receiver.name,
        receiverWishlist: receiver.wishlist,
        personalToken: giver.personalToken,
      }),
    ),
  );

  let emailsSent = 0;
  let emailsFailed = 0;

  for (const result of emailResults) {
    if (result.status === 'fulfilled') {
      emailsSent += 1;
    } else {
      emailsFailed += 1;
      if (process.env.NODE_ENV !== 'test') {
        console.error('Failed to send Santa email:', result.reason);
      }
    }
  }

  // Повертаємо лише агреговану статистику — жодних імен чи пар!
  res.json({
    isDrawn: true,
    totalParticipants: pairs.length,
    emailsSent,
    emailsFailed,
  });
});
