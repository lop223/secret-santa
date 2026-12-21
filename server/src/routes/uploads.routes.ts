import { type NextFunction, type Request, type Response, Router } from 'express';
import { RoomStatus } from '../generated/prisma/client.js';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { buildUploadPublicUrl, deleteUploadedFileByUrl, photoUpload } from '../lib/uploads.js';
import { getAuthenticatedUser, requireAuth } from '../middleware/auth.js';

export const uploadsRouter = Router({ mergeParams: true });

interface UploadTargetLocals {
  roomImageUrl?: string | null;
  participantImageUrl?: string | null;
}

async function verifyRoomAdminBeforeUpload(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
) {
  const user = getAuthenticatedUser(res);

  const room = await prisma.room.findUnique({
    where: { id: req.params.id },
    select: {
      id: true,
      adminId: true,
      status: true,
      isDrawn: true,
      imageUrl: true,
    },
  });

  if (!room) {
    throw new AppError(404, 'Кімнату не знайдено');
  }

  if (room.adminId !== user.id) {
    throw new AppError(403, 'Лише адміністратор кімнати може завантажувати фото');
  }

  if (room.status === RoomStatus.DRAWN || room.isDrawn) {
    throw new AppError(409, 'Неможливо змінювати фото після проведення розподілу');
  }

  (res.locals as UploadTargetLocals).roomImageUrl = room.imageUrl;
  next();
}

async function verifyParticipantBeforeUpload(
  req: Request<{ id: string; participantId: string }>,
  res: Response,
  next: NextFunction,
) {
  const participant = await prisma.participant.findFirst({
    where: {
      id: req.params.participantId,
      roomId: req.params.id,
    },
    select: {
      id: true,
      imageUrl: true,
    },
  });

  if (!participant) {
    throw new AppError(404, 'Учасника не знайдено');
  }

  (res.locals as UploadTargetLocals).participantImageUrl = participant.imageUrl;
  next();
}

// 1. Завантаження / заміна фото кімнати: POST /api/rooms/:id/photo
uploadsRouter.post(
  '/:id/photo',
  requireAuth,
  verifyRoomAdminBeforeUpload,
  photoUpload.single('photo'),
  async (req, res) => {
    if (!req.file) {
      throw new AppError(400, 'Файл зображення не надано (очікується поле photo)');
    }

    const previousImageUrl = (res.locals as UploadTargetLocals).roomImageUrl;
    const nextImageUrl = buildUploadPublicUrl(req.file.filename);

    try {
      const updated = await prisma.room.update({
        where: { id: req.params.id },
        data: { imageUrl: nextImageUrl },
        select: {
          id: true,
          imageUrl: true,
        },
      });

      await deleteUploadedFileByUrl(previousImageUrl);
      res.json(updated);
    } catch (err) {
      await deleteUploadedFileByUrl(nextImageUrl);
      throw err;
    }
  },
);

// 2. Завантаження / заміна фото учасника: POST /api/rooms/:id/participants/:participantId/photo
uploadsRouter.post(
  '/:id/participants/:participantId/photo',
  requireAuth,
  verifyRoomAdminBeforeUpload,
  verifyParticipantBeforeUpload,
  photoUpload.single('photo'),
  async (req, res) => {
    if (!req.file) {
      throw new AppError(400, 'Файл зображення не надано (очікується поле photo)');
    }

    const previousImageUrl = (res.locals as UploadTargetLocals).participantImageUrl;
    const nextImageUrl = buildUploadPublicUrl(req.file.filename);

    try {
      const updated = await prisma.participant.update({
        where: { id: req.params.participantId },
        data: { imageUrl: nextImageUrl },
        select: {
          id: true,
          imageUrl: true,
        },
      });

      await deleteUploadedFileByUrl(previousImageUrl);
      res.json(updated);
    } catch (err) {
      await deleteUploadedFileByUrl(nextImageUrl);
      throw err;
    }
  },
);
