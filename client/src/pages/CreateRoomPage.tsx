import { ImagePlus, X } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { createRoom, uploadRoomPhoto } from '../api/rooms';
import { createRoomSchema } from '../schemas/room.schema';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

interface FieldErrors {
  name?: string;
  budget?: string;
  photo?: string;
}

export function CreateRoomPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [budget, setBudget] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;

    if (previewUrl && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(previewUrl);
    }

    if (!file) {
      setPhotoFile(null);
      setPreviewUrl(null);
      setFieldErrors((prev) => ({ ...prev, photo: undefined }));
      return;
    }

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setPhotoFile(null);
      setPreviewUrl(null);
      setFieldErrors((prev) => ({
        ...prev,
        photo: 'Дозволені лише зображення у форматах JPEG, PNG або WebP',
      }));
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setPhotoFile(null);
      setPreviewUrl(null);
      setFieldErrors((prev) => ({
        ...prev,
        photo: 'Розмір зображення не повинен перевищувати 5 МБ',
      }));
      return;
    }

    setFieldErrors((prev) => ({ ...prev, photo: undefined }));
    setPhotoFile(file);
    setPreviewUrl(typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null);
  }

  function handleRemovePhoto() {
    if (previewUrl && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(previewUrl);
    }
    setPhotoFile(null);
    setPreviewUrl(null);
    setFieldErrors((prev) => ({ ...prev, photo: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);

    const parsed = createRoomSchema.safeParse({ name, budget });
    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'name' && !nextErrors.name) {
          nextErrors.name = issue.message;
        }
        if (field === 'budget' && !nextErrors.budget) {
          nextErrors.budget = issue.message;
        }
      }
      setFieldErrors((prev) => ({ ...prev, ...nextErrors }));
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const created = await createRoom(parsed.data);

      if (photoFile) {
        try {
          await uploadRoomPhoto(created.id, photoFile);
        } catch {
          // Кімната вже створена — перенаправляємо до неї, де фото можна завантажити повторно
        }
      }

      navigate(`/rooms/${created.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Не вдалося зʼєднатися із сервером. Спробуйте ще раз.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Створити кімнату</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Кімната створюється як чернетка: ви зможете додати учасників та опублікувати її, коли
            все буде готово.
          </p>
        </div>
        <Link
          to="/rooms"
          className="shrink-0 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          До списку
        </Link>
      </div>

      {serverError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div>
          <label htmlFor="room-name" className="mb-1.5 block text-sm font-semibold text-slate-800">
            Назва кімнати *
          </label>
          <input
            id="room-name"
            name="name"
            type="text"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 focus:border-red-600 focus:ring-2 focus:ring-red-600/20 focus:outline-none aria-[invalid=true]:border-red-500"
            placeholder="Наприклад: Офіс 2026 або Друзі"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(fieldErrors.name)}
            disabled={isSubmitting}
          />
          {fieldErrors.name && (
            <p role="alert" className="mt-1.5 text-sm text-red-600">
              {fieldErrors.name}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="room-budget"
            className="mb-1.5 block text-sm font-semibold text-slate-800"
          >
            Бюджет подарунка (необовʼязково)
          </label>
          <input
            id="room-budget"
            name="budget"
            type="text"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 focus:border-red-600 focus:ring-2 focus:ring-red-600/20 focus:outline-none aria-[invalid=true]:border-red-500"
            placeholder="Наприклад: до 500 грн"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            aria-invalid={Boolean(fieldErrors.budget)}
            disabled={isSubmitting}
          />
          {fieldErrors.budget && (
            <p role="alert" className="mt-1.5 text-sm text-red-600">
              {fieldErrors.budget}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="room-photo" className="mb-1.5 block text-sm font-semibold text-slate-800">
            Фото кімнати (необовʼязково)
          </label>
          <div className="flex flex-wrap items-center gap-4">
            <label
              htmlFor="room-photo"
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              <ImagePlus className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>{photoFile ? 'Змінити фото' : 'Вибрати фото'}</span>
              <input
                id="room-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                disabled={isSubmitting}
                className="sr-only"
              />
            </label>

            {photoFile && (
              <div className="flex items-center gap-2 text-sm text-slate-700">
                <span className="max-w-[220px] truncate">{photoFile.name}</span>
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  aria-label="Прибрати вибране фото"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {previewUrl && (
            <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
              <img
                src={previewUrl}
                alt="Попередній перегляд"
                className="h-44 w-full object-cover"
              />
            </div>
          )}

          {fieldErrors.photo && (
            <p role="alert" className="mt-1.5 text-sm text-red-600">
              {fieldErrors.photo}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center rounded-xl bg-red-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Створення кімнати...' : 'Створити кімнату'}
        </button>
      </form>
    </section>
  );
}
