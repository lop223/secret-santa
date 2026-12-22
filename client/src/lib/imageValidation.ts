export const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return 'Дозволені лише зображення у форматах JPEG, PNG або WebP';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Розмір зображення не повинен перевищувати 5 МБ';
  }
  return null;
}
