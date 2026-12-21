import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { RoomStatus } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { getUploadsDir, MAX_PHOTO_SIZE_BYTES } from '../lib/uploads.js';
import { emailService } from '../services/email.service.js';

// Мінімальний валідний буфер для тестів завантаження
const SAMPLE_PNG_BUFFER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const SAMPLE_JPG_BUFFER = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);

async function createLoggedInAgent(email: string) {
  let capturedCode = '';
  vi.spyOn(emailService, 'sendOtpCode').mockImplementationOnce(async (_e, code) => {
    capturedCode = code;
  });

  await request(app).post('/api/auth/request-code').send({ email });

  const agent = request.agent(app);
  const verifyRes = await agent.post('/api/auth/verify-code').send({ email, code: capturedCode });
  return { agent, userId: verifyRes.body.user.id as string };
}

function cleanUploadsTestDir() {
  const dir = getUploadsDir();
  if (fs.existsSync(dir)) {
    for (const file of fs.readdirSync(dir)) {
      fs.unlinkSync(path.join(dir, file));
    }
  }
}

describe('Photo Uploads API', () => {
  beforeEach(async () => {
    cleanUploadsTestDir();
    await prisma.authCode.deleteMany();
    await prisma.room.deleteMany();
    await prisma.user.deleteMany();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    cleanUploadsTestDir();
    await prisma.$disconnect();
  });

  it('uploads room photo for admin, serves it statically, and removes old file on replace', async () => {
    const { agent: adminAgent, userId: adminId } = await createLoggedInAgent('admin@example.com');

    const room = await prisma.room.create({
      data: { name: 'Офіс', adminId, status: RoomStatus.DRAFT },
    });

    const firstRes = await adminAgent
      .post(`/api/rooms/${room.id}/photo`)
      .attach('photo', SAMPLE_PNG_BUFFER, { filename: 'room.png', contentType: 'image/png' });

    expect(firstRes.status).toBe(200);
    expect(firstRes.body.imageUrl).toMatch(/^\/uploads\/.+\.png$/);

    const firstFilename = path.basename(firstRes.body.imageUrl as string);
    expect(fs.existsSync(path.join(getUploadsDir(), firstFilename))).toBe(true);

    // Перевіряємо роздачу статики
    const staticRes = await request(app).get(firstRes.body.imageUrl);
    expect(staticRes.status).toBe(200);

    // Заміна фото має видалити старий файл
    const secondRes = await adminAgent
      .post(`/api/rooms/${room.id}/photo`)
      .attach('photo', SAMPLE_JPG_BUFFER, { filename: 'room2.jpg', contentType: 'image/jpeg' });

    expect(secondRes.status).toBe(200);
    expect(secondRes.body.imageUrl).toMatch(/^\/uploads\/.+\.jpg$/);
    expect(fs.existsSync(path.join(getUploadsDir(), firstFilename))).toBe(false);
  });

  it('uploads participant photo for room admin', async () => {
    const { agent: adminAgent, userId: adminId } = await createLoggedInAgent('admin@example.com');

    const room = await prisma.room.create({
      data: { name: 'Команда', adminId, status: RoomStatus.DRAFT },
    });

    const participant = await prisma.participant.create({
      data: { roomId: room.id, name: 'Олег', email: 'oleg@example.com' },
    });

    const res = await adminAgent
      .post(`/api/rooms/${room.id}/participants/${participant.id}/photo`)
      .attach('photo', SAMPLE_PNG_BUFFER, { filename: 'oleg.png', contentType: 'image/png' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: participant.id,
      imageUrl: expect.stringMatching(/^\/uploads\/.+\.png$/),
    });
  });

  it('rejects non-admin users with 403 and unauthenticated with 401', async () => {
    const { userId: adminId } = await createLoggedInAgent('admin@example.com');
    const { agent: otherAgent } = await createLoggedInAgent('other@example.com');

    const room = await prisma.room.create({
      data: { name: 'Секретна', adminId, status: RoomStatus.DRAFT },
    });

    const unauthRes = await request(app)
      .post(`/api/rooms/${room.id}/photo`)
      .attach('photo', SAMPLE_PNG_BUFFER, { filename: 'a.png', contentType: 'image/png' });
    expect(unauthRes.status).toBe(401);

    const forbiddenRes = await otherAgent
      .post(`/api/rooms/${room.id}/photo`)
      .attach('photo', SAMPLE_PNG_BUFFER, { filename: 'a.png', contentType: 'image/png' });
    expect(forbiddenRes.status).toBe(403);
    expect(fs.readdirSync(getUploadsDir())).toHaveLength(0);
  });

  it('rejects invalid file format and oversized files with 400', async () => {
    const { agent: adminAgent, userId: adminId } = await createLoggedInAgent('admin@example.com');

    const room = await prisma.room.create({
      data: { name: 'Офіс', adminId, status: RoomStatus.DRAFT },
    });

    const badTypeRes = await adminAgent
      .post(`/api/rooms/${room.id}/photo`)
      .attach('photo', Buffer.from('not an image'), {
        filename: 'note.txt',
        contentType: 'text/plain',
      });
    expect(badTypeRes.status).toBe(400);

    const oversizedBuffer = Buffer.alloc(MAX_PHOTO_SIZE_BYTES + 1);
    const bigFileRes = await adminAgent
      .post(`/api/rooms/${room.id}/photo`)
      .attach('photo', oversizedBuffer, {
        filename: 'huge.png',
        contentType: 'image/png',
      });
    expect(bigFileRes.status).toBe(400);
    expect(fs.readdirSync(getUploadsDir())).toHaveLength(0);
  });

  it('forbids photo uploads when room is already DRAWN (409)', async () => {
    const { agent: adminAgent, userId: adminId } = await createLoggedInAgent('admin@example.com');

    const room = await prisma.room.create({
      data: { name: 'Завершена', adminId, status: RoomStatus.DRAWN, isDrawn: true },
    });

    const res = await adminAgent
      .post(`/api/rooms/${room.id}/photo`)
      .attach('photo', SAMPLE_PNG_BUFFER, { filename: 'room.png', contentType: 'image/png' });

    expect(res.status).toBe(409);
  });
});
