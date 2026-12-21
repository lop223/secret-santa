import { Router, type Response } from 'express';
import { AppError } from '../lib/errors.js';
import { getSessionCookieOptions, SESSION_COOKIE_NAME, signSessionToken } from '../lib/session.js';
import { getAuthenticatedUser, requireAuth } from '../middleware/auth.js';
import { requestCodeSchema, verifyCodeSchema } from '../schemas/auth.schema.js';
import {
  authenticateByInviteToken,
  authenticateByPersonalToken,
  requestOtpCode,
  verifyOtpCode,
} from '../services/auth.service.js';

export const authRouter = Router();

async function attachSessionCookie(res: Response, user: { id: string; email: string }) {
  const token = await signSessionToken({ userId: user.id, email: user.email });
  res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
}

// 1. Запит одноразового коду на пошту
authRouter.post('/request-code', async (req, res) => {
  const parsed = requestCodeSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(
      400,
      'Некоректний email',
      parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    );
  }

  await requestOtpCode(parsed.data.email);
  res.json({ message: 'Код підтвердження надіслано на пошту' });
});

// 2. Перевірка OTP-коду та створення сесії
authRouter.post('/verify-code', async (req, res) => {
  const parsed = verifyCodeSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(
      400,
      'Помилка валідації даних входу',
      parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    );
  }

  const user = await verifyOtpCode(parsed.data.email, parsed.data.code);
  await attachSessionCookie(res, user);

  res.json({ user });
});

// 3. Поточний авторизований користувач
authRouter.get('/me', requireAuth, (req, res) => {
  void req;
  const user = getAuthenticatedUser(res);
  res.json({ user });
});

// 4. Вихід із системи
authRouter.post('/logout', (_req, res) => {
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
  res.status(204).send();
});

// 5. Автовхід за токеном запрошення з листа
authRouter.post('/invite/:inviteToken', async (req, res) => {
  const result = await authenticateByInviteToken(req.params.inviteToken);
  await attachSessionCookie(res, result.user);
  res.json(result);
});

// 6. Автовхід за персональним токеном після розподілу
authRouter.post('/assignment/:personalToken', async (req, res) => {
  const result = await authenticateByPersonalToken(req.params.personalToken);
  await attachSessionCookie(res, result.user);
  res.json(result);
});
