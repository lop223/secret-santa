import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import multer from 'multer';
import { AppError } from './errors.js';

export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 МБ

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PHOTO_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_EXTENSIONS[file.mimetype]) {
      cb(new AppError(400, 'Дозволені лише зображення у форматах JPEG, PNG або WebP'));
      return;
    }
    cb(null, true);
  },
});

function getS3Config() {
  const endpoint = process.env.S3_ENDPOINT?.trim();
  const region = process.env.S3_REGION?.trim() || 'us-east-2';
  const bucket = process.env.S3_BUCKET?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    return null;
  }

  const normalizedEndpoint = endpoint.replace(/\/+$/, '');
  const publicBaseUrl = (
    process.env.S3_PUBLIC_BASE_URL?.trim() || `${normalizedEndpoint}/${bucket}`
  ).replace(/\/+$/, '');

  return {
    endpoint: normalizedEndpoint,
    region,
    bucket,
    accessKeyId,
    secretAccessKey,
    publicBaseUrl,
  };
}

function createS3Client(config: NonNullable<ReturnType<typeof getS3Config>>) {
  return new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    forcePathStyle: true, // Обов'язково для Neon Object Storage
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

export const imageStorage = {
  async uploadPhoto(buffer: Buffer, mimetype: string): Promise<string> {
    const config = getS3Config();
    if (!config) {
      // Локальний dev/test fallback без мережевих запитів
      return `data:${mimetype};base64,${buffer.toString('base64')}`;
    }

    const ext = ALLOWED_MIME_EXTENSIONS[mimetype] ?? '.bin';
    const key = `photos/${randomUUID()}${ext}`;
    const client = createS3Client(config);

    await client.send(
      new PutObjectCommand({
        Bucket: config.bucket,
        Key: key,
        Body: buffer,
        ContentType: mimetype,
      }),
    );

    return `${config.publicBaseUrl}/${key}`;
  },

  async deletePhotoByUrl(imageUrl: string | null | undefined): Promise<void> {
    if (!imageUrl) {
      return;
    }

    const config = getS3Config();
    if (!config) {
      return;
    }

    const prefix = `${config.publicBaseUrl}/`;
    if (!imageUrl.startsWith(prefix)) {
      return;
    }

    const key = imageUrl.slice(prefix.length);
    if (!key) {
      return;
    }

    const client = createS3Client(config);
    await client
      .send(
        new DeleteObjectCommand({
          Bucket: config.bucket,
          Key: key,
        }),
      )
      .catch(() => {
        // Ігноруємо помилки при видаленні старого файлу
      });
  },
};
