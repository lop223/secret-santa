import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppError } from './lib/errors.js';
import { ensureUploadsDir } from './lib/uploads.js';
import { assignmentsRouter } from './routes/assignments.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { roomsRouter } from './routes/rooms.routes.js';
import { uploadsRouter } from './routes/uploads.routes.js';
import { DrawError } from './services/draw.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();
app.use(express.json());
app.use(cookieParser());

// Роздача завантажених зображень
app.use('/uploads', express.static(ensureUploadsDir()));

// Healthcheck endpoint
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'secret-santa-api' });
});

// API маршрути
app.use('/api/auth', authRouter);
app.use('/api/rooms', uploadsRouter);
app.use('/api/rooms', roomsRouter);
app.use('/api/assignments', assignmentsRouter);

// 404 для неіснуючих API-маршрутів
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Глобальний обробник помилок
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  void _next;

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'Розмір файлу перевищує допустимий ліміт (макс. 5 МБ)' });
      return;
    }
    res.status(400).json({ error: 'Помилка завантаження файлу' });
    return;
  }

  if (err instanceof DrawError) {
    res.status(400).json({ error: err.message });
    return;
  }

  if (typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2002') {
    res.status(409).json({ error: 'Запис із такими унікальними даними вже існує' });
    return;
  }

  console.error(err);
  res.status(500).json({ error: 'Внутрішня помилка сервера' });
});

// Роздача зібраного React-додатку в production
if (process.env.NODE_ENV === 'production') {
  const clientDistPath = path.resolve(__dirname, '../../client/dist');
  app.use(express.static(clientDistPath));

  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}
