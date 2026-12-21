import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { AppError } from './errors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 МБ

const ALLOWED_MIME_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export function getUploadsDir(): string {
  if (process.env.UPLOADS_DIR?.trim()) {
    return path.resolve(process.env.UPLOADS_DIR.trim());
  }
  if (process.env.NODE_ENV === 'test') {
    return path.resolve(__dirname, '../../uploads-test');
  }
  return path.resolve(__dirname, '../../uploads');
}

export function ensureUploadsDir(): string {
  const dir = getUploadsDir();
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, ensureUploadsDir());
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_TYPES[file.mimetype] ?? '.bin';
    cb(null, `${randomUUID()}${ext}`);
  },
});

export const photoUpload = multer({
  storage,
  limits: {
    fileSize: MAX_PHOTO_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES[file.mimetype]) {
      cb(new AppError(400, 'Дозволені лише зображення у форматах JPEG, PNG або WebP'));
      return;
    }
    cb(null, true);
  },
});

export function buildUploadPublicUrl(filename: string): string {
  return `/uploads/${filename}`;
}

export async function deleteUploadedFileByUrl(imageUrl: string | null | undefined): Promise<void> {
  if (!imageUrl || !imageUrl.startsWith('/uploads/')) {
    return;
  }

  const filename = path.basename(imageUrl);
  const filePath = path.join(getUploadsDir(), filename);

  await fsPromises.unlink(filePath).catch(() => {
    // Ігноруємо, якщо файл уже видалено вручну
  });
}
