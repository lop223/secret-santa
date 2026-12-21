import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { createRoom } from '../api/rooms';
import { saveAdminToken } from '../lib/adminTokenStorage';
import { createRoomSchema } from '../schemas/room.schema';

interface FieldErrors {
  name?: string;
  budget?: string;
}

export function CreateRoomPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [budget, setBudget] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const created = await createRoom(parsed.data);
      saveAdminToken(created.id, created.adminToken);
      navigate(`/rooms/${created.id}?token=${encodeURIComponent(created.adminToken)}`);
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
      <h1 className="text-2xl font-bold text-slate-900">Створити кімнату</h1>
      <p className="mt-1.5 mb-6 text-slate-600">
        Організуйте обмін подарунками: створіть групу, додайте учасників та запустіть жеребкування.
        Жоден учасник не дізнається зайвого!
      </p>

      {serverError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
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
