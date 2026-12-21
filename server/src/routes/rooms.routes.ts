import { Router } from 'express';
import { ParticipantStatus, RoomStatus } from '../generated/prisma/client.js';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { deleteUploadedFileByUrl } from '../lib/uploads.js';
import { getAuthenticatedUser, requireAuth } from '../middleware/auth.js';
import { createRoomSchema } from '../schemas/room.schema.js';
import {
  addParticipantSchema,
  updateMyParticipationSchema,
} from '../schemas/participant.schema.js';
import { assignSecretSanta, MIN_PARTICIPANTS } from '../services/draw.service.js';
import { emailService } from '../services/email.service.js';

export const roomsRouter = Router();

// Усі маршрути кімнат вимагають авторизації
roomsRouter.use(requireAuth);

// 1. Список усіх кімнат користувача (створені мною + куди запросили після публікації)
roomsRouter.get('/', async (_req, res) => {
  const user = getAuthenticatedUser(res);

  const rooms = await prisma.room.findMany({
    where: {
      OR: [
        { adminId: user.id },
        {
          status: { in: [RoomStatus.OPEN, RoomStatus.DRAWN] },
          participants: {
            some: {
              OR: [{ userId: user.id }, { email: user.email }],
            },
          },
        },
      ],
    },
    select: {
      id: true,
      name: true,
      budget: true,
      imageUrl: true,
      status: true,
      adminId: true,
      createdAt: true,
      participants: {
        select: {
          userId: true,
          email: true,
          status: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const payload = rooms.map((room) => {
    const myParticipant = room.participants.find(
      (p) => p.userId === user.id || p.email === user.email,
    );
    const confirmedCount = room.participants.filter(
      (p) => p.status === ParticipantStatus.CONFIRMED,
    ).length;

    return {
      id: room.id,
      name: room.name,
      budget: room.budget,
      imageUrl: room.imageUrl,
      status: room.status,
      role: room.adminId === user.id ? ('ADMIN' as const) : ('PARTICIPANT' as const),
      isParticipant: Boolean(myParticipant),
      myStatus: myParticipant?.status ?? null,
      participantsCount: room.participants.length,
      confirmedCount,
      createdAt: room.createdAt,
    };
  });

  res.json(payload);
});

// 2. Створення нової кімнати (у статусі DRAFT)
roomsRouter.post('/', async (req, res) => {
  const user = getAuthenticatedUser(res);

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
      adminId: user.id,
      status: RoomStatus.DRAFT,
    },
    select: {
      id: true,
      name: true,
      budget: true,
      imageUrl: true,
      status: true,
      createdAt: true,
    },
  });

  res.status(201).json(room);
});

// 3. Деталі кімнати (із суворою приватністю побажань і email)
roomsRouter.get('/:id', async (req, res) => {
  const user = getAuthenticatedUser(res);

  const room = await prisma.room.findUnique({
    where: { id: req.params.id },
    select: {
      id: true,
      name: true,
      budget: true,
      imageUrl: true,
      status: true,
      adminId: true,
      createdAt: true,
      participants: {
        select: {
          id: true,
          userId: true,
          name: true,
          email: true,
          imageUrl: true,
          wishlist: true,
          status: true,
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!room) {
    throw new AppError(404, 'Кімнату не знайдено');
  }

  const isAdmin = room.adminId === user.id;
  const isParticipant = room.participants.some(
    (p) => p.userId === user.id || p.email === user.email,
  );

  // Не-адмін не має доступу, якщо він не учасник або якщо кімната ще в статусі DRAFT
  if (!isAdmin && (!isParticipant || room.status === RoomStatus.DRAFT)) {
    throw new AppError(403, 'У вас немає доступу до цієї кімнати');
  }

  res.json({
    id: room.id,
    name: room.name,
    budget: room.budget,
    imageUrl: room.imageUrl,
    status: room.status,
    isAdmin,
    createdAt: room.createdAt,
    participants: room.participants.map((p) => {
      const isMe = p.userId === user.id || p.email === user.email;
      return {
        id: p.id,
        name: p.name,
        imageUrl: p.imageUrl,
        status: p.status,
        isMe,
        ...(isAdmin || isMe ? { email: p.email } : {}),
        ...(isMe ? { wishlist: p.wishlist } : {}),
      };
    }),
  });
});

// 4. Додавання учасника (лише адмін і тільки до публікації — статус DRAFT)
roomsRouter.post('/:id/participants', async (req, res) => {
  const user = getAuthenticatedUser(res);

  const room = await prisma.room.findUnique({
    where: { id: req.params.id },
    select: { id: true, adminId: true, status: true },
  });

  if (!room) {
    throw new AppError(404, 'Кімнату не знайдено');
  }
  if (room.adminId !== user.id) {
    throw new AppError(403, 'Лише адміністратор кімнати може додавати учасників');
  }
  if (room.status !== RoomStatus.DRAFT) {
    throw new AppError(409, 'Додавати нових учасників можна лише до публікації кімнати');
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

  const participant = await prisma.$transaction(async (tx) => {
    const existing = await tx.participant.findUnique({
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

    const participantUser = await tx.user.upsert({
      where: { email: parsed.data.email },
      update: {},
      create: { email: parsed.data.email },
      select: { id: true },
    });

    return tx.participant.create({
      data: {
        roomId: room.id,
        userId: participantUser.id,
        name: parsed.data.name,
        email: parsed.data.email,
        status: ParticipantStatus.PENDING,
      },
      select: {
        id: true,
        name: true,
        email: true,
        imageUrl: true,
        status: true,
        userId: true,
      },
    });
  });

  res.status(201).json({
    id: participant.id,
    name: participant.name,
    email: participant.email,
    imageUrl: participant.imageUrl,
    status: participant.status,
    isMe: participant.userId === user.id,
  });
});

// 5. Видалення учасника (лише адмін, у статусі DRAFT або OPEN)
roomsRouter.delete('/:id/participants/:participantId', async (req, res) => {
  const user = getAuthenticatedUser(res);

  const room = await prisma.room.findUnique({
    where: { id: req.params.id },
    select: { id: true, adminId: true, status: true },
  });

  if (!room) {
    throw new AppError(404, 'Кімнату не знайдено');
  }
  if (room.adminId !== user.id) {
    throw new AppError(403, 'Лише адміністратор кімнати може видаляти учасників');
  }
  if (room.status === RoomStatus.DRAWN) {
    throw new AppError(409, 'Неможливо видалити учасника після проведення розподілу');
  }

  const participant = await prisma.participant.findFirst({
    where: {
      id: req.params.participantId,
      roomId: room.id,
    },
    select: { id: true, imageUrl: true },
  });

  if (!participant) {
    throw new AppError(404, 'Учасника не знайдено');
  }

  await prisma.participant.delete({
    where: { id: participant.id },
  });

  await deleteUploadedFileByUrl(participant.imageUrl);
  res.status(204).send();
});

// 6. Публікація кімнати та розсилка запрошень учасникам
roomsRouter.post('/:id/publish', async (req, res) => {
  const user = getAuthenticatedUser(res);

  const room = await prisma.room.findUnique({
    where: { id: req.params.id },
    select: { id: true, name: true, budget: true, adminId: true, status: true },
  });

  if (!room) {
    throw new AppError(404, 'Кімнату не знайдено');
  }
  if (room.adminId !== user.id) {
    throw new AppError(403, 'Лише адміністратор може опублікувати кімнату');
  }
  if (room.status !== RoomStatus.DRAFT) {
    throw new AppError(409, 'Кімнату вже опубліковано');
  }

  const participants = await prisma.$transaction(async (tx) => {
    const list = await tx.participant.findMany({
      where: { roomId: room.id },
      orderBy: { createdAt: 'asc' },
    });

    if (list.length < MIN_PARTICIPANTS) {
      throw new AppError(
        400,
        `Для публікації кімнати потрібно мінімум ${MIN_PARTICIPANTS} учасники`,
      );
    }

    const updated = await tx.room.updateMany({
      where: { id: room.id, status: RoomStatus.DRAFT },
      data: { status: RoomStatus.OPEN },
    });

    if (updated.count === 0) {
      throw new AppError(409, 'Кімнату вже опубліковано');
    }

    return list;
  });

  const emailResults = await Promise.allSettled(
    participants.map((p) =>
      emailService.sendRoomInvitation({
        roomName: room.name,
        budget: room.budget,
        participantName: p.name,
        participantEmail: p.email,
        inviteToken: p.inviteToken,
      }),
    ),
  );

  const emailsSent = emailResults.filter((r) => r.status === 'fulfilled').length;
  const emailsFailed = emailResults.length - emailsSent;

  res.json({
    status: RoomStatus.OPEN,
    totalParticipants: participants.length,
    emailsSent,
    emailsFailed,
  });
});

// 7. Підтвердження участі та заповнення/редагування власного побажання
roomsRouter.patch('/:id/my-participation', async (req, res) => {
  const user = getAuthenticatedUser(res);

  const room = await prisma.room.findUnique({
    where: { id: req.params.id },
    select: { id: true, status: true },
  });

  if (!room) {
    throw new AppError(404, 'Кімнату не знайдено');
  }

  const participant = await prisma.participant.findFirst({
    where: {
      roomId: room.id,
      OR: [{ userId: user.id }, { email: user.email }],
    },
    select: { id: true, confirmedAt: true },
  });

  if (!participant) {
    throw new AppError(403, 'Ви не є учасником цієї кімнати');
  }

  if (room.status === RoomStatus.DRAFT) {
    throw new AppError(409, 'Кімната ще не опублікована');
  }

  if (room.status === RoomStatus.DRAWN) {
    throw new AppError(409, 'Неможливо змінювати побажання після проведення розподілу');
  }

  const parsed = updateMyParticipationSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(
      400,
      'Помилка валідації побажання',
      parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    );
  }

  const updated = await prisma.participant.update({
    where: { id: participant.id },
    data: {
      userId: user.id,
      status: ParticipantStatus.CONFIRMED,
      confirmedAt: participant.confirmedAt ?? new Date(),
      wishlist: parsed.data.wishlist,
    },
    select: {
      id: true,
      name: true,
      email: true,
      imageUrl: true,
      status: true,
      wishlist: true,
    },
  });

  res.json({
    ...updated,
    isMe: true,
  });
});

// 8. Запуск розподілу (лише адмін, статус OPEN, всі учасники CONFIRMED)
roomsRouter.post('/:id/draw', async (req, res) => {
  const user = getAuthenticatedUser(res);

  const room = await prisma.room.findUnique({
    where: { id: req.params.id },
    select: { id: true, name: true, budget: true, adminId: true, status: true },
  });

  if (!room) {
    throw new AppError(404, 'Кімнату не знайдено');
  }
  if (room.adminId !== user.id) {
    throw new AppError(403, 'Лише адміністратор може запустити розподіл');
  }
  if (room.status === RoomStatus.DRAFT) {
    throw new AppError(409, 'Спочатку опублікуйте кімнату та дочекайтеся підтверджень учасників');
  }
  if (room.status === RoomStatus.DRAWN) {
    throw new AppError(409, 'Розподіл у цій кімнаті вже проведено');
  }

  const pairs = await prisma.$transaction(async (tx) => {
    const participants = await tx.participant.findMany({
      where: { roomId: room.id },
      orderBy: { createdAt: 'asc' },
    });

    if (participants.length < MIN_PARTICIPANTS) {
      throw new AppError(
        400,
        `Для проведення розподілу потрібно мінімум ${MIN_PARTICIPANTS} учасники`,
      );
    }

    const hasPending = participants.some((p) => p.status !== ParticipantStatus.CONFIRMED);
    if (hasPending) {
      throw new AppError(409, 'Почати розподіл можна лише коли всі учасники підтвердять участь');
    }

    const locked = await tx.room.updateMany({
      where: { id: room.id, status: RoomStatus.OPEN },
      data: { status: RoomStatus.DRAWN },
    });

    if (locked.count === 0) {
      throw new AppError(409, 'Розподіл у цій кімнаті вже проведено');
    }

    const generatedPairs = assignSecretSanta(participants);

    for (const { giver, receiver } of generatedPairs) {
      await tx.participant.update({
        where: { id: giver.id },
        data: { assignedToId: receiver.id },
      });
    }

    return generatedPairs;
  });

  // Розсилаємо листи ЛИШЕ з посиланням на персональну сторінку (без імені підопічного)
  const emailResults = await Promise.allSettled(
    pairs.map(({ giver }) =>
      emailService.sendDrawReadyNotification({
        roomName: room.name,
        budget: room.budget,
        participantName: giver.name,
        participantEmail: giver.email,
        personalToken: giver.personalToken,
      }),
    ),
  );

  const emailsSent = emailResults.filter((r) => r.status === 'fulfilled').length;
  const emailsFailed = emailResults.length - emailsSent;

  res.json({
    status: RoomStatus.DRAWN,
    totalParticipants: pairs.length,
    emailsSent,
    emailsFailed,
  });
});
