import { timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { Room } from '../generated/prisma/client.js';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';

function tokensMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export function getAuthorizedRoom(res: Response): Room {
  const room = res.locals.room as Room | undefined;
  if (!room) {
    throw new Error('Room not found in response locals');
  }
  return room;
}

export async function requireRoomAdmin(
  req: Request<{ id: string } & Record<string, string>>,
  res: Response,
  next: NextFunction,
) {
  const token = req.header('x-admin-token')?.trim();

  if (!token) {
    throw new AppError(401, 'Необхідний токен адміністратора (x-admin-token)');
  }

  const room = await prisma.room.findUnique({
    where: { id: req.params.id },
  });

  if (!room) {
    throw new AppError(404, 'Кімнату не знайдено');
  }

  if (!tokensMatch(token, room.adminToken)) {
    throw new AppError(403, 'Невірний токен адміністратора');
  }

  res.locals.room = room;
  next();
}
