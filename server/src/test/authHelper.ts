import request from 'supertest';
import { vi } from 'vitest';
import { app } from '../app.js';
import { emailService } from '../services/email.service.js';

export async function loginAs(email: string) {
  let capturedCode = '';
  vi.spyOn(emailService, 'sendOtpCode').mockImplementationOnce(async (_e, code) => {
    capturedCode = code;
  });

  await request(app).post('/api/auth/request-code').send({ email });

  const agent = request.agent(app);
  const res = await agent.post('/api/auth/verify-code').send({ email, code: capturedCode });

  return {
    agent,
    user: res.body.user as { id: string; email: string },
  };
}
