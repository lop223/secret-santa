import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { SESSION_COOKIE_NAME, verifySessionToken } from '../lib/session.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
}

export function getAuthenticatedUser(res: Response): AuthenticatedUser {
  const user = res.locals.user as AuthenticatedUser | undefined;
  if (!user) {
    throw new Error('Authenticated user not found in response locals');
  }
  return user;
}

async function resolveUserFromCookie(req: Request): Promise<AuthenticatedUser | null> {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const rawToken = cookies?.[SESSION_COOKIE_NAME];

  if (typeof rawToken !== 'string' || !rawToken) {
    return null;
  }

  const payload = await verifySessionToken(rawToken);
  if (!payload) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, email: true },
  });

  return user;
}

export async function optionalAuth(req: Request, res: Response, next: NextFunction) {
  const user = await resolveUserFromCookie(req);
  if (user) {
    res.locals.user = user;
  }
  next();
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = await resolveUserFromCookie(req);

  if (!user) {
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    throw new AppError(401, 'Необхідна авторизація');
  }

  res.locals.user = user;
  next();
}
