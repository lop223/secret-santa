import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';

describe('Rooms & Participants API', () => {
  beforeEach(async () => {
    await prisma.room.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('POST /api/rooms', () => {
    it('creates a room and returns adminToken', async () => {
      const res = await request(app).post('/api/rooms').send({
        name: '  Офіс 2026  ',
        budget: '500 грн',
      });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        name: 'Офіс 2026',
        budget: '500 грн',
        isDrawn: false,
      });
      expect(res.body.id).toEqual(expect.any(String));
      expect(res.body.adminToken).toEqual(expect.any(String));
    });

    it('returns 400 on invalid room payload', async () => {
      const res = await request(app).post('/api/rooms').send({ name: '   ' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
      expect(res.body).toHaveProperty('details');
    });
  });

  describe('GET /api/rooms/:id', () => {
    it('returns 401 when x-admin-token is missing', async () => {
      const createRes = await request(app).post('/api/rooms').send({ name: 'Друзі' });

      const res = await request(app).get(`/api/rooms/${createRes.body.id}`);

      expect(res.status).toBe(401);
    });

    it('returns 403 when x-admin-token is invalid', async () => {
      const createRes = await request(app).post('/api/rooms').send({ name: 'Друзі' });

      const res = await request(app)
        .get(`/api/rooms/${createRes.body.id}`)
        .set('x-admin-token', 'wrong-token');

      expect(res.status).toBe(403);
    });

    it('returns 404 when room does not exist', async () => {
      const res = await request(app)
        .get('/api/rooms/non-existent-id')
        .set('x-admin-token', 'some-token');

      expect(res.status).toBe(404);
    });

    it('returns room with participants and omits private tokens/assignments', async () => {
      const createRes = await request(app).post('/api/rooms').send({ name: 'Команда' });
      const { id: roomId, adminToken } = createRes.body;

      await request(app)
        .post(`/api/rooms/${roomId}/participants`)
        .set('x-admin-token', adminToken)
        .send({ name: 'Олег', email: 'oleg@example.com', wishlist: 'Кава' });

      const res = await request(app).get(`/api/rooms/${roomId}`).set('x-admin-token', adminToken);

      expect(res.status).toBe(200);
      expect(res.body.adminToken).toBeUndefined();
      expect(res.body.participants).toHaveLength(1);
      expect(res.body.participants[0]).toMatchObject({
        name: 'Олег',
        email: 'oleg@example.com',
        wishlist: 'Кава',
      });
      // Перевірка приватності: секретні поля не повинні витікати в API
      expect(res.body.participants[0].personalToken).toBeUndefined();
      expect(res.body.participants[0].assignedToId).toBeUndefined();
    });
  });

  describe('POST /api/rooms/:id/participants', () => {
    it('adds participant and prevents duplicate email in the same room (409)', async () => {
      const createRes = await request(app).post('/api/rooms').send({ name: 'Сімʼя' });
      const { id: roomId, adminToken } = createRes.body;

      const first = await request(app)
        .post(`/api/rooms/${roomId}/participants`)
        .set('x-admin-token', adminToken)
        .send({ name: 'Анна', email: '  Anna@Example.COM ' });

      expect(first.status).toBe(201);
      expect(first.body.email).toBe('anna@example.com');
      expect(first.body.personalToken).toBeUndefined();

      const duplicate = await request(app)
        .post(`/api/rooms/${roomId}/participants`)
        .set('x-admin-token', adminToken)
        .send({ name: 'Анна 2', email: 'anna@example.com' });

      expect(duplicate.status).toBe(409);
    });

    it('forbids adding participant after draw is completed (409)', async () => {
      const createRes = await request(app).post('/api/rooms').send({ name: 'Закрита кімната' });
      const { id: roomId, adminToken } = createRes.body;

      await prisma.room.update({
        where: { id: roomId },
        data: { isDrawn: true },
      });

      const res = await request(app)
        .post(`/api/rooms/${roomId}/participants`)
        .set('x-admin-token', adminToken)
        .send({ name: 'Іван', email: 'ivan@example.com' });

      expect(res.status).toBe(409);
    });
  });

  describe('DELETE /api/rooms/:id/participants/:participantId', () => {
    it('deletes participant before draw and returns 404 if repeated', async () => {
      const createRes = await request(app).post('/api/rooms').send({ name: 'Група' });
      const { id: roomId, adminToken } = createRes.body;

      const addRes = await request(app)
        .post(`/api/rooms/${roomId}/participants`)
        .set('x-admin-token', adminToken)
        .send({ name: 'Марія', email: 'maria@example.com' });

      const participantId = addRes.body.id;

      const delRes = await request(app)
        .delete(`/api/rooms/${roomId}/participants/${participantId}`)
        .set('x-admin-token', adminToken);

      expect(delRes.status).toBe(204);

      const secondDelRes = await request(app)
        .delete(`/api/rooms/${roomId}/participants/${participantId}`)
        .set('x-admin-token', adminToken);

      expect(secondDelRes.status).toBe(404);
    });

    it('prevents deleting participant from another room (404)', async () => {
      const roomA = (await request(app).post('/api/rooms').send({ name: 'Кімната A' })).body;
      const roomB = (await request(app).post('/api/rooms').send({ name: 'Кімната B' })).body;

      const participantInA = (
        await request(app)
          .post(`/api/rooms/${roomA.id}/participants`)
          .set('x-admin-token', roomA.adminToken)
          .send({ name: 'Петро', email: 'petro@example.com' })
      ).body;

      const res = await request(app)
        .delete(`/api/rooms/${roomB.id}/participants/${participantInA.id}`)
        .set('x-admin-token', roomB.adminToken);

      expect(res.status).toBe(404);
    });

    it('forbids deleting participant after draw is completed (409)', async () => {
      const room = (await request(app).post('/api/rooms').send({ name: 'Група' })).body;
      const participant = (
        await request(app)
          .post(`/api/rooms/${room.id}/participants`)
          .set('x-admin-token', room.adminToken)
          .send({ name: 'Олена', email: 'olena@example.com' })
      ).body;

      await prisma.room.update({
        where: { id: room.id },
        data: { isDrawn: true },
      });

      const res = await request(app)
        .delete(`/api/rooms/${room.id}/participants/${participant.id}`)
        .set('x-admin-token', room.adminToken);

      expect(res.status).toBe(409);
    });
  });
});
