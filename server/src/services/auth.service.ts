import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { RoomStatus } from '../generated/prisma/client.js';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { emailService } from './email.service.js';

export const OTP_TTL_MINUTES = 10;
export const MAX_OTP_ATTEMPTS = 5;

function generateOtpCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

function hashOtpCode(email: string, code: string): string {
  return createHash('sha256').update(`${email}:${code}`).digest('hex');
}

function hashesMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export async function requestOtpCode(email: string): Promise<void> {
  const code = generateOtpCode();
  const codeHash = hashOtpCode(email, code);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    // Інвалідуємо попередні невикористані коди для цього email
    await tx.authCode.updateMany({
      where: { email, usedAt: null },
      data: { usedAt: new Date() },
    });

    await tx.authCode.create({
      data: {
        email,
        codeHash,
        expiresAt,
      },
    });
  });

  await emailService.sendOtpCode(email, code, OTP_TTL_MINUTES);
}

export async function verifyOtpCode(email: string, code: string) {
  const authCode = await prisma.authCode.findFirst({
    where: { email, usedAt: null },
    orderBy: { createdAt: 'desc' },
  });

  if (!authCode) {
    throw new AppError(401, 'Код не знайдено або він вже використаний. Запросіть новий код.');
  }

  if (authCode.expiresAt <= new Date()) {
    throw new AppError(401, 'Термін дії коду закінчився. Запросіть новий код.');
  }

  if (authCode.attempts >= MAX_OTP_ATTEMPTS) {
    throw new AppError(429, 'Забагато невдалих спроб. Запросіть новий код.');
  }

  const incomingHash = hashOtpCode(email, code);

  if (!hashesMatch(incomingHash, authCode.codeHash)) {
    const nextAttempts = authCode.attempts + 1;
    await prisma.authCode.update({
      where: { id: authCode.id },
      data: {
        attempts: nextAttempts,
        ...(nextAttempts >= MAX_OTP_ATTEMPTS ? { usedAt: new Date() } : {}),
      },
    });
    throw new AppError(401, 'Невірний код підтвердження');
  }

  return prisma.$transaction(async (tx) => {
    const consumed = await tx.authCode.updateMany({
      where: { id: authCode.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    if (consumed.count === 0) {
      throw new AppError(401, 'Код уже використано');
    }

    return tx.user.upsert({
      where: { email },
      update: {},
      create: { email },
      select: { id: true, email: true },
    });
  });
}

export async function authenticateByInviteToken(inviteToken: string) {
  const participant = await prisma.participant.findUnique({
    where: { inviteToken },
    select: {
      id: true,
      email: true,
      userId: true,
      room: {
        select: {
          id: true,
          status: true,
        },
      },
    },
  });

  if (!participant || participant.room.status === RoomStatus.DRAFT) {
    throw new AppError(404, 'Запрошення не знайдено або кімната ще не опублікована');
  }

  const user = await prisma.$transaction(async (tx) => {
    const ensuredUser = await tx.user.upsert({
      where: { email: participant.email },
      update: {},
      create: { email: participant.email },
      select: { id: true, email: true },
    });

    if (participant.userId !== ensuredUser.id) {
      await tx.participant.update({
        where: { id: participant.id },
        data: { userId: ensuredUser.id },
      });
    }

    return ensuredUser;
  });

  return {
    user,
    roomId: participant.room.id,
  };
}

export async function authenticateByPersonalToken(personalToken: string) {
  const participant = await prisma.participant.findUnique({
    where: { personalToken },
    select: {
      id: true,
      email: true,
      userId: true,
      room: {
        select: {
          id: true,
          status: true,
        },
      },
    },
  });

  if (!participant) {
    throw new AppError(404, 'Персональне посилання не знайдено');
  }

  if (participant.room.status !== RoomStatus.DRAWN) {
    throw new AppError(409, 'Розподіл у цій кімнаті ще не проведено');
  }

  const user = await prisma.$transaction(async (tx) => {
    const ensuredUser = await tx.user.upsert({
      where: { email: participant.email },
      update: {},
      create: { email: participant.email },
      select: { id: true, email: true },
    });

    if (participant.userId !== ensuredUser.id) {
      await tx.participant.update({
        where: { id: participant.id },
        data: { userId: ensuredUser.id },
      });
    }

    return ensuredUser;
  });

  return {
    user,
    roomId: participant.room.id,
  };
}
