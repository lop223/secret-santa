import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import {
  addParticipant,
  deleteParticipant,
  drawRoom,
  getRoom,
  type DrawResult,
  type RoomDetails,
} from '../api/rooms';
import { getAdminToken, saveAdminToken } from '../lib/adminTokenStorage';
import { addParticipantSchema } from '../schemas/participant.schema';

const MIN_PARTICIPANTS = 3;

interface ParticipantFieldErrors {
  name?: string;
  email?: string;
  wishlist?: string;
}

export function RoomPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();

  const urlToken = searchParams.get('token')?.trim() || null;
  const storedToken = id ? getAdminToken(id) : null;
  const adminToken = urlToken || storedToken;

  const [room, setRoom] = useState<RoomDetails | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Стан копіювання посилання
  const [copied, setCopied] = useState(false);

  // Стан форми додавання учасника
  const [participantName, setParticipantName] = useState('');
  const [participantEmail, setParticipantEmail] = useState('');
  const [participantWishlist, setParticipantWishlist] = useState('');
  const [fieldErrors, setFieldErrors] = useState<ParticipantFieldErrors>({});
  const [addError, setAddError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  // Стан видалення та запуску жеребкування
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showDrawConfirm, setShowDrawConfirm] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawResult, setDrawResult] = useState<DrawResult | null>(null);

  useEffect(() => {
    if (!id || !adminToken) {
      return;
    }

    if (urlToken) {
      saveAdminToken(id, urlToken);
    }

    let cancelled = false;

    getRoom(id, adminToken)
      .then((data) => {
        if (!cancelled) {
          setRoom(data);
          setLoadError(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError) {
          if (err.status === 401 || err.status === 403) {
            setLoadError(
              'Доступ заборонено. Переконайтеся, що ви відкрили повне посилання організатора з токеном.',
            );
          } else if (err.status === 404) {
            setLoadError('Кімнату не знайдено.');
          } else {
            setLoadError(err.message);
          }
        } else {
          setLoadError('Не вдалося завантажити дані кімнати.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, adminToken, urlToken]);

  if (!id || !adminToken) {
    return (
      <section className="card">
        <h1>Немає доступу до кімнати</h1>
        <p className="subtitle">
          Для керування кімнатою потрібне секретне посилання організатора з токеном доступу.
        </p>
        <Link to="/" className="btn btn-primary">
          Створити нову кімнату
        </Link>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="card">
        <h1>Помилка доступу</h1>
        <div role="alert" className="alert-error">
          {loadError}
        </div>
        <Link to="/" className="btn btn-primary">
          На головну
        </Link>
      </section>
    );
  }

  if (!room) {
    return (
      <section className="card">
        <p>Завантаження кімнати...</p>
      </section>
    );
  }

  const adminUrl = `${window.location.origin}/rooms/${room.id}?token=${encodeURIComponent(adminToken)}`;
  const canDraw = !room.isDrawn && room.participants.length >= MIN_PARTICIPANTS;

  async function handleCopyAdminLink() {
    try {
      await navigator.clipboard.writeText(adminUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setActionError('Не вдалося скопіювати посилання. Скопіюйте його з адресного рядка.');
    }
  }

  async function handleAddParticipant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!room || !adminToken) return;

    setAddError(null);
    setActionError(null);

    const parsed = addParticipantSchema.safeParse({
      name: participantName,
      email: participantEmail,
      wishlist: participantWishlist,
    });

    if (!parsed.success) {
      const nextErrors: ParticipantFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'name' && !nextErrors.name) nextErrors.name = issue.message;
        if (field === 'email' && !nextErrors.email) nextErrors.email = issue.message;
        if (field === 'wishlist' && !nextErrors.wishlist) nextErrors.wishlist = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setIsAdding(true);

    try {
      const created = await addParticipant(room.id, adminToken, parsed.data);
      setRoom((prev) => (prev ? { ...prev, participants: [...prev.participants, created] } : prev));
      setParticipantName('');
      setParticipantEmail('');
      setParticipantWishlist('');
    } catch (err) {
      if (err instanceof ApiError) {
        setAddError(err.message);
      } else {
        setAddError('Не вдалося додати учасника. Спробуйте ще раз.');
      }
    } finally {
      setIsAdding(false);
    }
  }

  async function handleDeleteParticipant(participantId: string) {
    if (!room || !adminToken) return;

    setActionError(null);
    setDeletingId(participantId);

    try {
      await deleteParticipant(room.id, adminToken, participantId);
      setRoom((prev) =>
        prev
          ? {
              ...prev,
              participants: prev.participants.filter((p) => p.id !== participantId),
            }
          : prev,
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError(err.message);
      } else {
        setActionError('Не вдалося видалити учасника.');
      }
    } finally {
      setDeletingId(null);
    }
  }

  async function handleConfirmDraw() {
    if (!room || !adminToken) return;

    setActionError(null);
    setIsDrawing(true);

    try {
      const result = await drawRoom(room.id, adminToken);
      setDrawResult(result);
      setRoom((prev) => (prev ? { ...prev, isDrawn: true } : prev));
      setShowDrawConfirm(false);
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError(err.message);
      } else {
        setActionError('Сталася помилка під час запуску розподілу.');
      }
    } finally {
      setIsDrawing(false);
    }
  }

  return (
    <div className="stack">
      {/* Картка кімнати */}
      <section className="card">
        <div className="row-between">
          <div>
            <h1>{room.name}</h1>
            <p className="subtitle">
              {room.budget ? `Бюджет подарунка: ${room.budget}` : 'Бюджет не обмежено'}
            </p>
          </div>
          <span className={`badge ${room.isDrawn ? 'badge-success' : ''}`}>
            {room.isDrawn ? 'Розподіл завершено' : 'Збір учасників'}
          </span>
        </div>

        <div className="alert-warning">
          <div className="row-between" style={{ alignItems: 'center' }}>
            <span>
              <strong>Важливо:</strong> збережіть це посилання організатора, щоб не втратити доступ
              до керування кімнатою.
            </span>
            <button type="button" className="btn btn-secondary" onClick={handleCopyAdminLink}>
              {copied ? 'Посилання скопійовано!' : 'Скопіювати посилання'}
            </button>
          </div>
        </div>
      </section>

      {/* Фінальний статус після розподілу */}
      {room.isDrawn && (
        <section className="card">
          <div className="alert-success" role="status">
            <strong>Розподіл завершено! Листи надіслано учасникам.</strong>
            {drawResult && (
              <p style={{ margin: '0.5rem 0 0' }}>
                Успішно надіслано: {drawResult.emailsSent} із {drawResult.totalParticipants}.
                {drawResult.emailsFailed > 0 && (
                  <> Не вдалося надіслати: {drawResult.emailsFailed}.</>
                )}
              </p>
            )}
          </div>
          <p className="hint-text">
            Для збереження таємниці результати розподілу не відображаються на цій сторінці — кожен
            учасник отримав свого підопічного на електронну пошту.
          </p>
        </section>
      )}

      {/* Форма додавання учасника (лише до розподілу) */}
      {!room.isDrawn && (
        <section className="card">
          <h2>Додати учасника</h2>
          <p className="subtitle">Вкажіть імʼя, email для сповіщення та побажання за бажанням.</p>

          {addError && (
            <div role="alert" className="alert-error">
              {addError}
            </div>
          )}

          <form onSubmit={handleAddParticipant} noValidate>
            <div className="form-group">
              <label htmlFor="participant-name">Імʼя *</label>
              <input
                id="participant-name"
                type="text"
                className="input"
                placeholder="Наприклад: Олег"
                value={participantName}
                onChange={(e) => setParticipantName(e.target.value)}
                aria-invalid={Boolean(fieldErrors.name)}
                disabled={isAdding}
              />
              {fieldErrors.name && (
                <p role="alert" className="field-error">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="participant-email">Email *</label>
              <input
                id="participant-email"
                type="email"
                className="input"
                placeholder="oleg@example.com"
                value={participantEmail}
                onChange={(e) => setParticipantEmail(e.target.value)}
                aria-invalid={Boolean(fieldErrors.email)}
                disabled={isAdding}
              />
              {fieldErrors.email && (
                <p role="alert" className="field-error">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="participant-wishlist">Побажання (необовʼязково)</label>
              <input
                id="participant-wishlist"
                type="text"
                className="input"
                placeholder="Наприклад: книга або теплий плед"
                value={participantWishlist}
                onChange={(e) => setParticipantWishlist(e.target.value)}
                aria-invalid={Boolean(fieldErrors.wishlist)}
                disabled={isAdding}
              />
              {fieldErrors.wishlist && (
                <p role="alert" className="field-error">
                  {fieldErrors.wishlist}
                </p>
              )}
            </div>

            <button type="submit" className="btn btn-secondary" disabled={isAdding}>
              {isAdding ? 'Додавання...' : 'Додати учасника'}
            </button>
          </form>
        </section>
      )}

      {/* Список учасників та запуск розподілу */}
      <section className="card">
        <div className="row-between" style={{ alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ margin: 0 }}>Учасники ({room.participants.length})</h2>
        </div>

        {actionError && (
          <div role="alert" className="alert-error">
            {actionError}
          </div>
        )}

        {room.participants.length === 0 ? (
          <p className="subtitle" style={{ marginBottom: 0 }}>
            Поки що немає жодного учасника. Додайте щонайменше {MIN_PARTICIPANTS} людей, щоб
            запустити розподіл.
          </p>
        ) : (
          <ul className="participant-list">
            {room.participants.map((participant) => (
              <li key={participant.id} className="participant-item">
                <div className="participant-meta">
                  <div className="participant-name">{participant.name}</div>
                  <div className="participant-email">{participant.email}</div>
                  {participant.wishlist && (
                    <div className="participant-wishlist">Побажання: {participant.wishlist}</div>
                  )}
                </div>

                {!room.isDrawn && (
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => handleDeleteParticipant(participant.id)}
                    disabled={deletingId === participant.id || isDrawing}
                  >
                    {deletingId === participant.id ? 'Видалення...' : 'Видалити'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {!room.isDrawn && (
          <div style={{ marginTop: '1.5rem' }}>
            {!showDrawConfirm ? (
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!canDraw || isDrawing}
                  onClick={() => setShowDrawConfirm(true)}
                >
                  Запустити розподіл
                </button>
                {room.participants.length < MIN_PARTICIPANTS && (
                  <p className="hint-text">
                    Для запуску розподілу потрібно мінімум {MIN_PARTICIPANTS} учасники (зараз:{' '}
                    {room.participants.length}).
                  </p>
                )}
              </>
            ) : (
              <div className="confirm-box" role="dialog" aria-label="Підтвердження розподілу">
                <strong>Запустити розподіл зараз?</strong>
                <p style={{ margin: '0.375rem 0 0' }}>
                  Ця дія незворотна: після старту ви не зможете додавати або видаляти учасників, а
                  кожен отримає листа зі своїм підопічним.
                </p>
                <div className="confirm-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={isDrawing}
                    onClick={handleConfirmDraw}
                  >
                    {isDrawing ? 'Розподіл...' : 'Так, провести розподіл'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={isDrawing}
                    onClick={() => setShowDrawConfirm(false)}
                  >
                    Скасувати
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
