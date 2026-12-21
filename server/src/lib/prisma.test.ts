import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ParticipantStatus, RoomStatus } from '../generated/prisma/client.js';
import { prisma } from './prisma.js';

describe('Prisma v2 schema', () => {
  beforeEach(async () => {
    await prisma.authCode.deleteMany();
    await prisma.room.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('creates User, AuthCode, Room (DRAFT), and Participant (PENDING) with defaults', async () => {
    const user = await prisma.user.create({
      data: { email: 'admin@example.com' },
    });

    const authCode = await prisma.authCode.create({
      data: {
        email: 'admin@example.com',
        codeHash: 'sha256-sample-hash',
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    expect(authCode.attempts).toBe(0);
    expect(authCode.usedAt).toBeNull();

    const room = await prisma.room.create({
      data: {
        name: 'Офіс 2026',
        adminId: user.id,
        imageUrl: '/uploads/room.jpg',
      },
    });

    expect(room.status).toBe(RoomStatus.DRAFT);
    expect(room.imageUrl).toBe('/uploads/room.jpg');

    const participant = await prisma.participant.create({
      data: {
        roomId: room.id,
        userId: user.id,
        name: 'Олег',
        email: 'oleg@example.com',
        imageUrl: '/uploads/oleg.jpg',
      },
    });

    expect(participant.status).toBe(ParticipantStatus.PENDING);
    expect(participant.confirmedAt).toBeNull();
    expect(participant.inviteToken).toEqual(expect.any(String));
    expect(participant.personalToken).toEqual(expect.any(String));
  });
});
