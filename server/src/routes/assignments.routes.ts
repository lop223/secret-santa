import { Router } from 'express';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';

export const assignmentsRouter = Router();

assignmentsRouter.get('/:personalToken', async (req, res) => {
  const { personalToken } = req.params;

  const participant = await prisma.participant.findUnique({
    where: { personalToken },
    select: {
      name: true,
      room: {
        select: {
          name: true,
          budget: true,
          isDrawn: true,
        },
      },
      assignedTo: {
        select: {
          name: true,
          wishlist: true,
        },
      },
    },
  });

  if (!participant) {
    throw new AppError(404, 'Персональне посилання не знайдено');
  }

  if (!participant.room.isDrawn || !participant.assignedTo) {
    throw new AppError(409, 'Розподіл у цій кімнаті ще не проведено');
  }

  res.json({
    room: {
      name: participant.room.name,
      budget: participant.room.budget,
    },
    participantName: participant.name,
    receiverName: participant.assignedTo.name,
    receiverWishlist: participant.assignedTo.wishlist,
  });
});
