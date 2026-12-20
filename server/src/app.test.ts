import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from './app.js';

describe('API Healthcheck', () => {
  it('GET /api/health returns 200 and status ok', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      service: 'secret-santa-api',
    });
  });

  it('GET /api/unknown returns 404 JSON', async () => {
    const res = await request(app).get('/api/unknown');

    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error');
  });
});
