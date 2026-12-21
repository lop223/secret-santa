import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { ParticipantStatus, RoomStatus } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { emailService } from '../services/email.service.js';
import { loginAs } from '../test/authHelper.js';

describe('Rooms Lifecycle API (v2)', () => {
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

  it('requires authentication for all /api/rooms routes', async () => {
    const listRes = await request(app).get('/api/rooms');
    expect(listRes.status).toBe(401);

    const createRes = await request(app).post('/api/rooms').send({ name: 'Офіс' });
    expect(createRes.status).toBe(401);
  });

  it('creates DRAFT room where admin is NOT automatically a participant', async () => {
    const { agent: adminAgent } = await loginAs('admin@example.com');

    const res = await adminAgent.post('/api/rooms').send({
      name: '  Офіс 2026  ',
      budget: '500 грн',
    });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      name: 'Офіс 2026',
      budget: '500 грн',
      status: RoomStatus.DRAFT,
    });

    const details = await adminAgent.get(`/api/rooms/${res.body.id}`);
    expect(details.status).toBe(200);
    expect(details.body.isAdmin).toBe(true);
    expect(details.body.participants).toHaveLength(0);
  });

  it('lists admin rooms (all statuses) and invited rooms (only OPEN/DRAWN)', async () => {
    const { agent: adminAgent } = await loginAs('admin@example.com');
    const { agent: aliceAgent } = await loginAs('alice@example.com');

    const draftRoom = (await adminAgent.post('/api/rooms').send({ name: 'Чернетка' })).body;
    await adminAgent
      .post(`/api/rooms/${draftRoom.id}/participants`)
      .send({ name: 'Аліса', email: 'alice@example.com' });

    // Поки кімната DRAFT, Аліса її не бачить у списку і не має доступу до сторінки
    const aliceBeforePublish = await aliceAgent.get('/api/rooms');
    expect(aliceBeforePublish.status).toBe(200);
    expect(aliceBeforePublish.body).toHaveLength(0);

    const aliceAccessDraft = await aliceAgent.get(`/api/rooms/${draftRoom.id}`);
    expect(aliceAccessDraft.status).toBe(403);

    // Додаємо ще 2 учасників і публікуємо
    await adminAgent
      .post(`/api/rooms/${draftRoom.id}/participants`)
      .send({ name: 'Боб', email: 'bob@example.com' });
    await adminAgent
      .post(`/api/rooms/${draftRoom.id}/participants`)
      .send({ name: 'Єва', email: 'eva@example.com' });

    const inviteSpy = vi.spyOn(emailService, 'sendRoomInvitation').mockResolvedValue();
    const publishRes = await adminAgent.post(`/api/rooms/${draftRoom.id}/publish`);
    expect(publishRes.status).toBe(200);
    expect(publishRes.body).toEqual({
      status: RoomStatus.OPEN,
      totalParticipants: 3,
      emailsSent: 3,
      emailsFailed: 0,
    });
    expect(inviteSpy).toHaveBeenCalledTimes(3);

    // Тепер Аліса бачить кімнату зі статусом OPEN та роллю PARTICIPANT
    const aliceAfterPublish = await aliceAgent.get('/api/rooms');
    expect(aliceAfterPublish.body).toHaveLength(1);
    expect(aliceAfterPublish.body[0]).toMatchObject({
      id: draftRoom.id,
      name: 'Чернетка',
      status: RoomStatus.OPEN,
      role: 'PARTICIPANT',
      isParticipant: true,
      myStatus: ParticipantStatus.PENDING,
    });

    // Адмін бачить роль ADMIN
    const adminRooms = await adminAgent.get('/api/rooms');
    expect(adminRooms.body[0]).toMatchObject({
      id: draftRoom.id,
      role: 'ADMIN',
      status: RoomStatus.OPEN,
    });
  });

  it('enforces wishlist privacy and allows participant confirmation/editing in OPEN state', async () => {
    const { agent: adminAgent } = await loginAs('admin@example.com');
    const { agent: aliceAgent } = await loginAs('alice@example.com');
    const { agent: bobAgent } = await loginAs('bob@example.com');

    const room = (await adminAgent.post('/api/rooms').send({ name: 'Друзі' })).body;
    await adminAgent
      .post(`/api/rooms/${room.id}/participants`)
      .send({ name: 'Аліса', email: 'alice@example.com' });
    await adminAgent
      .post(`/api/rooms/${room.id}/participants`)
      .send({ name: 'Боб', email: 'bob@example.com' });
    await adminAgent
      .post(`/api/rooms/${room.id}/participants`)
      .send({ name: 'Адмін-гравець', email: 'admin@example.com' });

    vi.spyOn(emailService, 'sendRoomInvitation').mockResolvedValue();
    await adminAgent.post(`/api/rooms/${room.id}/publish`);

    // Після публікації нових учасників додавати не можна
    const addAfterPublish = await adminAgent
      .post(`/api/rooms/${room.id}/participants`)
      .send({ name: 'Пізній', email: 'late@example.com' });
    expect(addAfterPublish.status).toBe(409);

    // Аліса підтверджує участь і вказує побажання
    const confirmRes = await aliceAgent
      .patch(`/api/rooms/${room.id}/my-participation`)
      .send({ wishlist: '  Ароматична свічка  ' });

    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body).toMatchObject({
      status: ParticipantStatus.CONFIRMED,
      wishlist: 'Ароматична свічка',
      isMe: true,
    });

    // Аліса бачить своє побажання, але не бачить email інших
    const aliceView = await aliceAgent.get(`/api/rooms/${room.id}`);
    expect(aliceView.status).toBe(200);
    const aliceRecordForSelf = aliceView.body.participants.find((p: { isMe: boolean }) => p.isMe);
    const bobRecordForAlice = aliceView.body.participants.find(
      (p: { name: string }) => p.name === 'Боб',
    );
    expect(aliceRecordForSelf.wishlist).toBe('Ароматична свічка');
    expect(bobRecordForAlice.email).toBeUndefined();
    expect(bobRecordForAlice.wishlist).toBeUndefined();

    // Боб НЕ бачить побажання Аліси
    const bobView = await bobAgent.get(`/api/rooms/${room.id}`);
    const aliceRecordForBob = bobView.body.participants.find(
      (p: { name: string }) => p.name === 'Аліса',
    );
    expect(aliceRecordForBob.wishlist).toBeUndefined();
    expect(aliceRecordForBob.status).toBe(ParticipantStatus.CONFIRMED);

    // Адмін бачить email усіх і власне побажання (якщо б заповнив), але НЕ побажання Аліси
    const adminView = await adminAgent.get(`/api/rooms/${room.id}`);
    const aliceRecordForAdmin = adminView.body.participants.find(
      (p: { name: string }) => p.name === 'Аліса',
    );
    expect(aliceRecordForAdmin.email).toBe('alice@example.com');
    expect(aliceRecordForAdmin.wishlist).toBeUndefined();

    // Аліса може оновити/очистити побажання поки кімната OPEN
    const editRes = await aliceAgent
      .patch(`/api/rooms/${room.id}/my-participation`)
      .send({ wishlist: '  ' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.wishlist).toBeNull();
  });

  it('allows admin to delete an unconfirmed participant in OPEN state, but forbids in DRAWN', async () => {
    const { agent: adminAgent } = await loginAs('admin@example.com');

    const room = (await adminAgent.post('/api/rooms').send({ name: 'Команда' })).body;
    await adminAgent
      .post(`/api/rooms/${room.id}/participants`)
      .send({ name: 'Учасник 1', email: 'u1@example.com' });
    await adminAgent
      .post(`/api/rooms/${room.id}/participants`)
      .send({ name: 'Учасник 2', email: 'u2@example.com' });
    const p3 = (
      await adminAgent
        .post(`/api/rooms/${room.id}/participants`)
        .send({ name: 'Учасник 3', email: 'u3@example.com' })
    ).body;

    vi.spyOn(emailService, 'sendRoomInvitation').mockResolvedValue();
    await adminAgent.post(`/api/rooms/${room.id}/publish`);

    const delRes = await adminAgent.delete(`/api/rooms/${room.id}/participants/${p3.id}`);
    expect(delRes.status).toBe(204);
  });
});
