import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { RoomStatus } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { emailService } from '../services/email.service.js';

describe('Auth API (OTP & Email Link Auto-Login)', () => {
  beforeEach(async () => {
    await prisma.authCode.deleteMany();
    await prisma.room.deleteMany();
    await prisma.user.deleteMany();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('completes full OTP flow: request -> verify -> /me -> logout', async () => {
    let capturedCode = '';
    const sendOtpSpy = vi
      .spyOn(emailService, 'sendOtpCode')
      .mockImplementation(async (_email, code) => {
        capturedCode = code;
      });

    const reqRes = await request(app)
      .post('/api/auth/request-code')
      .send({ email: '  User@Example.COM  ' });

    expect(reqRes.status).toBe(200);
    expect(sendOtpSpy).toHaveBeenCalledWith(
      'user@example.com',
      expect.stringMatching(/^\d{6}$/),
      10,
    );

    const agent = request.agent(app);

    const verifyRes = await agent.post('/api/auth/verify-code').send({
      email: 'user@example.com',
      code: capturedCode,
    });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.user).toEqual({
      id: expect.any(String),
      email: 'user@example.com',
    });

    const setCookieHeader = verifyRes.headers['set-cookie']?.[0] ?? '';
    expect(setCookieHeader).toContain('santa_session=');
    expect(setCookieHeader).toContain('HttpOnly');
    expect(setCookieHeader).toContain('SameSite=Lax');

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user).toEqual(verifyRes.body.user);

    // Повторне використання того ж OTP-коду заборонене
    const reuseRes = await request(app).post('/api/auth/verify-code').send({
      email: 'user@example.com',
      code: capturedCode,
    });
    expect(reuseRes.status).toBe(401);

    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(204);

    const meAfterLogout = await agent.get('/api/auth/me');
    expect(meAfterLogout.status).toBe(401);
  });

  it('rejects expired OTP code', async () => {
    let capturedCode = '';
    vi.spyOn(emailService, 'sendOtpCode').mockImplementation(async (_email, code) => {
      capturedCode = code;
    });

    await request(app).post('/api/auth/request-code').send({ email: 'oleg@example.com' });

    await prisma.authCode.updateMany({
      where: { email: 'oleg@example.com' },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const verifyRes = await request(app).post('/api/auth/verify-code').send({
      email: 'oleg@example.com',
      code: capturedCode,
    });

    expect(verifyRes.status).toBe(401);
  });

  it('blocks OTP after 5 failed attempts', async () => {
    let capturedCode = '';
    vi.spyOn(emailService, 'sendOtpCode').mockImplementation(async (_email, code) => {
      capturedCode = code;
    });

    await request(app).post('/api/auth/request-code').send({ email: 'anna@example.com' });

    const wrongCode = capturedCode === '000000' ? '111111' : '000000';

    for (let i = 0; i < 5; i++) {
      const failRes = await request(app).post('/api/auth/verify-code').send({
        email: 'anna@example.com',
        code: wrongCode,
      });
      expect(failRes.status).toBe(401);
    }

    // Навіть із правильним кодом після 5 невдалих спроб вхід заблоковано
    const blockedRes = await request(app).post('/api/auth/verify-code').send({
      email: 'anna@example.com',
      code: capturedCode,
    });
    expect(blockedRes.status).toBe(401);
  });

  it('returns 401 on /api/auth/me without session cookie', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('authenticates automatically via inviteToken only when room is published', async () => {
    const room = await prisma.room.create({
      data: {
        name: 'Офіс',
        status: RoomStatus.DRAFT,
      },
    });

    const participant = await prisma.participant.create({
      data: {
        roomId: room.id,
        name: 'Іван',
        email: 'ivan@example.com',
      },
    });

    // У статусі DRAFT інвайт ще не активний
    const draftRes = await request(app).post(`/api/auth/invite/${participant.inviteToken}`);
    expect(draftRes.status).toBe(404);

    // Публікуємо кімнату
    await prisma.room.update({
      where: { id: room.id },
      data: { status: RoomStatus.OPEN },
    });

    const agent = request.agent(app);
    const openRes = await agent.post(`/api/auth/invite/${participant.inviteToken}`);

    expect(openRes.status).toBe(200);
    expect(openRes.body).toEqual({
      user: {
        id: expect.any(String),
        email: 'ivan@example.com',
      },
      roomId: room.id,
    });

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('ivan@example.com');

    const updatedParticipant = await prisma.participant.findUniqueOrThrow({
      where: { id: participant.id },
    });
    expect(updatedParticipant.userId).toBe(openRes.body.user.id);
  });

  it('authenticates automatically via personalToken only when room is DRAWN', async () => {
    const room = await prisma.room.create({
      data: {
        name: 'Друзі',
        status: RoomStatus.OPEN,
      },
    });

    const participant = await prisma.participant.create({
      data: {
        roomId: room.id,
        name: 'Марія',
        email: 'maria@example.com',
      },
    });

    const notDrawnRes = await request(app).post(
      `/api/auth/assignment/${participant.personalToken}`,
    );
    expect(notDrawnRes.status).toBe(409);

    await prisma.room.update({
      where: { id: room.id },
      data: { status: RoomStatus.DRAWN },
    });

    const agent = request.agent(app);
    const drawnRes = await agent.post(`/api/auth/assignment/${participant.personalToken}`);

    expect(drawnRes.status).toBe(200);
    expect(drawnRes.body).toEqual({
      user: {
        id: expect.any(String),
        email: 'maria@example.com',
      },
      roomId: room.id,
    });

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('maria@example.com');
  });
});
