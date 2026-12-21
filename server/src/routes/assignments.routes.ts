import { Router } from 'express';
import { RoomStatus } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { getAuthenticatedUser, requireAuth } from '../middleware/auth.js';

export const assignmentsRouter = Router();

assignmentsRouter.get('/', requireAuth, async (_req, res) => {
  const user = getAuthenticatedUser(res);

  const records = await prisma.participant.findMany({
    where: {
      OR: [{ userId: user.id }, { email: user.email }],
      assignedToId: { not: null },
      room: {
        status: RoomStatus.DRAWN,
      },
    },
    select: {
      room: {
        select: {
          id: true,
          name: true,
          budget: true,
          imageUrl: true,
        },
      },
      assignedTo: {
        select: {
          name: true,
          imageUrl: true,
          wishlist: true,
        },
      },
    },
    orderBy: {
      room: {
        createdAt: 'desc',
      },
    },
  });

  const payload = records
    .filter((item) => item.assignedTo !== null)
    .map((item) => ({
      roomId: item.room.id,
      roomName: item.room.name,
      roomBudget: item.room.budget,
      roomImageUrl: item.room.imageUrl,
      receiverName: item.assignedTo!.name,
      receiverImageUrl: item.assignedTo!.imageUrl,
      receiverWishlist: item.assignedTo!.wishlist,
    }));

  res.json(payload);
});
