import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';
import { emailService } from '../services/email.service.js';

async function createRoomWithParticipants(count: number) {
  const roomRes = await request(app).post('/api/rooms').send({
    name: 'Новорічний Офіс',
    budget: '700 грн',
  });
  const { id: roomId, adminToken } = roomRes.body as { id: string; adminToken: string };

  for (let i = 1; i <= count; i++) {
    await request(app)
      .post(`/api/rooms/${roomId}/participants`)
      .set('x-admin-token', adminToken)
      .send({
        name: `Учасник ${i}`,
        email: `user${i}@example.com`,
        wishlist: `Подарунок ${i}`,
      });
  }

  return { roomId, adminToken };
}

describe('Draw & Assignments API', () => {
  beforeEach(async () => {
    await prisma.room.deleteMany();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('POST /api/rooms/:id/draw', () => {
    it('requires valid admin token (401 / 403)', async () => {
      const { roomId } = await createRoomWithParticipants(3);

      const noToken = await request(app).post(`/api/rooms/${roomId}/draw`);
      expect(noToken.status).toBe(401);

      const badToken = await request(app)
        .post(`/api/rooms/${roomId}/draw`)
        .set('x-admin-token', 'wrong-token');
      expect(badToken.status).toBe(403);
    });

    it('returns 400 when fewer than 3 participants and keeps isDrawn false', async () => {
      const { roomId, adminToken } = await createRoomWithParticipants(2);
      const sendSpy = vi.spyOn(emailService, 'sendSantaAssignment').mockResolvedValue();

      const res = await request(app)
        .post(`/api/rooms/${roomId}/draw`)
        .set('x-admin-token', adminToken);

      expect(res.status).toBe(400);
      expect(sendSpy).not.toHaveBeenCalled();

      // Перевіряємо, що транзакція відкотилася і кімната не заблокована
      const roomInDb = await prisma.room.findUniqueOrThrow({ where: { id: roomId } });
      expect(roomInDb.isDrawn).toBe(false);
    });

    it('draws pairs atomically, sends emails, hides pairs from response, and blocks re-draw', async () => {
      const { roomId, adminToken } = await createRoomWithParticipants(4);
      const sendSpy = vi.spyOn(emailService, 'sendSantaAssignment').mockResolvedValue();

      const drawRes = await request(app)
        .post(`/api/rooms/${roomId}/draw`)
        .set('x-admin-token', adminToken);

      expect(drawRes.status).toBe(200);
      expect(drawRes.body).toEqual({
        isDrawn: true,
        totalParticipants: 4,
        emailsSent: 4,
        emailsFailed: 0,
      });

      // У відповіді на /draw не повинно бути жодних імен, пошт чи токенів
      const serialized = JSON.stringify(drawRes.body);
      expect(serialized).not.toContain('Учасник');
      expect(serialized).not.toContain('@example.com');

      expect(sendSpy).toHaveBeenCalledTimes(4);

      // Перевірка стану в БД: ніхто не випав сам собі, кожен отримав 1 раз
      const participants = await prisma.participant.findMany({ where: { roomId } });
      const assignedIds = new Set(participants.map((p) => p.assignedToId));
      expect(assignedIds.size).toBe(4);
      expect(assignedIds.has(null)).toBe(false);
      for (const p of participants) {
        expect(p.assignedToId).not.toBe(p.id);
      }

      // Адмін GET /api/rooms/:id все ще не бачить assignedToId та personalToken
      const roomGetRes = await request(app)
        .get(`/api/rooms/${roomId}`)
        .set('x-admin-token', adminToken);

      expect(roomGetRes.status).toBe(200);
      expect(roomGetRes.body.isDrawn).toBe(true);
      for (const p of roomGetRes.body.participants) {
        expect(p.assignedToId).toBeUndefined();
        expect(p.personalToken).toBeUndefined();
      }

      // Повторний запуск жеребкування заборонений (409)
      const secondDraw = await request(app)
        .post(`/api/rooms/${roomId}/draw`)
        .set('x-admin-token', adminToken);

      expect(secondDraw.status).toBe(409);
      expect(sendSpy).toHaveBeenCalledTimes(4);
    });

    it('reports partial email failures without rolling back the draw', async () => {
      const { roomId, adminToken } = await createRoomWithParticipants(3);
      vi.spyOn(emailService, 'sendSantaAssignment')
        .mockResolvedValueOnce()
        .mockRejectedValueOnce(new Error('SMTP temporary error'))
        .mockResolvedValueOnce();

      const drawRes = await request(app)
        .post(`/api/rooms/${roomId}/draw`)
        .set('x-admin-token', adminToken);

      expect(drawRes.status).toBe(200);
      expect(drawRes.body).toEqual({
        isDrawn: true,
        totalParticipants: 3,
        emailsSent: 2,
        emailsFailed: 1,
      });

      const roomInDb = await prisma.room.findUniqueOrThrow({ where: { id: roomId } });
      expect(roomInDb.isDrawn).toBe(true);
    });
  });

  describe('GET /api/assignments/:personalToken', () => {
    it('returns 404 for unknown personalToken', async () => {
      const res = await request(app).get('/api/assignments/non-existent-token');

      expect(res.status).toBe(404);
    });

    it('returns 409 when draw has not been executed yet', async () => {
      const { roomId } = await createRoomWithParticipants(3);
      const participant = await prisma.participant.findFirstOrThrow({ where: { roomId } });

      const res = await request(app).get(`/api/assignments/${participant.personalToken}`);

      expect(res.status).toBe(409);
    });

    it('returns only the assigned receiver for the given personalToken', async () => {
      const { roomId, adminToken } = await createRoomWithParticipants(3);
      vi.spyOn(emailService, 'sendSantaAssignment').mockResolvedValue();

      await request(app).post(`/api/rooms/${roomId}/draw`).set('x-admin-token', adminToken);

      const giver = await prisma.participant.findFirstOrThrow({
        where: { roomId },
        include: { assignedTo: true },
      });

      const res = await request(app).get(`/api/assignments/${giver.personalToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        room: {
          name: 'Новорічний Офіс',
          budget: '700 грн',
        },
        participantName: giver.name,
        receiverName: giver.assignedTo!.name,
        receiverWishlist: giver.assignedTo!.wishlist,
      });

      // Перевіряємо, що не витікають email-адреси чи інші учасники
      expect(JSON.stringify(res.body)).not.toContain('@example.com');
    });
  });
});
