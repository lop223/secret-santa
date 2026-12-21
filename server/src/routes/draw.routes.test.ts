import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { RoomStatus } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { emailService } from '../services/email.service.js';
import { loginAs } from '../test/authHelper.js';

describe('Draw & My Assignments API (v2)', () => {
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

  it('blocks draw while room is DRAFT or while any participant is PENDING', async () => {
    const { agent: adminAgent } = await loginAs('admin@example.com');
    const { agent: u1Agent } = await loginAs('u1@example.com');
    const { agent: u2Agent } = await loginAs('u2@example.com');

    const room = (await adminAgent.post('/api/rooms').send({ name: 'Офіс' })).body;

    await adminAgent
      .post(`/api/rooms/${room.id}/participants`)
      .send({ name: 'Олег', email: 'u1@example.com' });
    await adminAgent
      .post(`/api/rooms/${room.id}/participants`)
      .send({ name: 'Анна', email: 'u2@example.com' });
    await adminAgent
      .post(`/api/rooms/${room.id}/participants`)
      .send({ name: 'Іван', email: 'u3@example.com' });

    // У статусі DRAFT запуск заборонено
    const drawDraft = await adminAgent.post(`/api/rooms/${room.id}/draw`);
    expect(drawDraft.status).toBe(409);

    vi.spyOn(emailService, 'sendRoomInvitation').mockResolvedValue();
    await adminAgent.post(`/api/rooms/${room.id}/publish`);

    // Лише 2 з 3 підтвердили — запуск заборонено
    await u1Agent.patch(`/api/rooms/${room.id}/my-participation`).send({ wishlist: 'Чай' });
    await u2Agent.patch(`/api/rooms/${room.id}/my-participation`).send({ wishlist: 'Кава' });

    const drawPending = await adminAgent.post(`/api/rooms/${room.id}/draw`);
    expect(drawPending.status).toBe(409);
  });

  it('draws pairs when all confirmed, sends link-only emails, and exposes personal assignments', async () => {
    const { agent: adminAgent } = await loginAs('admin@example.com');
    const { agent: u1Agent } = await loginAs('u1@example.com');
    const { agent: u2Agent } = await loginAs('u2@example.com');
    const { agent: u3Agent } = await loginAs('u3@example.com');

    const room = (await adminAgent.post('/api/rooms').send({ name: 'Святкова', budget: '500 грн' }))
      .body;

    await adminAgent
      .post(`/api/rooms/${room.id}/participants`)
      .send({ name: 'Олег', email: 'u1@example.com' });
    await adminAgent
      .post(`/api/rooms/${room.id}/participants`)
      .send({ name: 'Анна', email: 'u2@example.com' });
    await adminAgent
      .post(`/api/rooms/${room.id}/participants`)
      .send({ name: 'Іван', email: 'u3@example.com' });

    vi.spyOn(emailService, 'sendRoomInvitation').mockResolvedValue();
    await adminAgent.post(`/api/rooms/${room.id}/publish`);

    await u1Agent.patch(`/api/rooms/${room.id}/my-participation`).send({ wishlist: 'Книга' });
    await u2Agent.patch(`/api/rooms/${room.id}/my-participation`).send({ wishlist: 'Плед' });
    await u3Agent.patch(`/api/rooms/${room.id}/my-participation`).send({ wishlist: 'Шкарпетки' });

    const drawEmailSpy = vi.spyOn(emailService, 'sendDrawReadyNotification').mockResolvedValue();

    const drawRes = await adminAgent.post(`/api/rooms/${room.id}/draw`);
    expect(drawRes.status).toBe(200);
    expect(drawRes.body).toEqual({
      status: RoomStatus.DRAWN,
      totalParticipants: 3,
      emailsSent: 3,
      emailsFailed: 0,
    });
    expect(drawEmailSpy).toHaveBeenCalledTimes(3);

    // Повторний розподіл заборонений
    const reDraw = await adminAgent.post(`/api/rooms/${room.id}/draw`);
    expect(reDraw.status).toBe(409);

    // Адмін, який не є учасником, отримує порожній список /api/assignments
    const adminAssignments = await adminAgent.get('/api/assignments');
    expect(adminAssignments.status).toBe(200);
    expect(adminAssignments.body).toEqual([]);

    // Кожен учасник бачить ТІЛЬКИ свого підопічного і його побажання
    const u1Assignments = await u1Agent.get('/api/assignments');
    expect(u1Assignments.status).toBe(200);
    expect(u1Assignments.body).toHaveLength(1);
    expect(u1Assignments.body[0]).toMatchObject({
      roomId: room.id,
      roomName: 'Святкова',
      roomBudget: '500 грн',
    });
    expect(['Анна', 'Іван']).toContain(u1Assignments.body[0].receiverName);
    expect(['Плед', 'Шкарпетки']).toContain(u1Assignments.body[0].receiverWishlist);

    // Після розподілу редагування побажань заборонене (409)
    const editAfterDraw = await u1Agent
      .patch(`/api/rooms/${room.id}/my-participation`)
      .send({ wishlist: 'Нове побажання' });
    expect(editAfterDraw.status).toBe(409);
  });

  it('requires auth on GET /api/assignments', async () => {
    const res = await request(app).get('/api/assignments');
    expect(res.status).toBe(401);
  });
});
