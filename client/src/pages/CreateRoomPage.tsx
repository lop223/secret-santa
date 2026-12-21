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
    <section className="card">
      <h1>Створити кімнату</h1>
      <p className="subtitle">
        Організуйте обмін подарунками: створіть групу, додайте учасників та запустіть жеребкування.
        Жоден учасник не дізнається зайвого!
      </p>

      {serverError && (
        <div role="alert" className="alert-error">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label htmlFor="room-name">Назва кімнати *</label>
          <input
            id="room-name"
            name="name"
            type="text"
            className="input"
            placeholder="Наприклад: Офіс 2026 або Друзі"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(fieldErrors.name)}
            disabled={isSubmitting}
          />
          {fieldErrors.name && (
            <p role="alert" className="field-error">
              {fieldErrors.name}
            </p>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="room-budget">Бюджет подарунка (необовʼязково)</label>
          <input
            id="room-budget"
            name="budget"
            type="text"
            className="input"
            placeholder="Наприклад: до 500 грн"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            aria-invalid={Boolean(fieldErrors.budget)}
            disabled={isSubmitting}
          />
          {fieldErrors.budget && (
            <p role="alert" className="field-error">
              {fieldErrors.budget}
            </p>
          )}
        </div>

        <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
          {isSubmitting ? 'Створення кімнати...' : 'Створити кімнату'}
        </button>
      </form>
    </section>
  );
}
