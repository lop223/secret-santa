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

  const [copied, setCopied] = useState(false);

  const [participantName, setParticipantName] = useState('');
  const [participantEmail, setParticipantEmail] = useState('');
  const [participantWishlist, setParticipantWishlist] = useState('');
  const [fieldErrors, setFieldErrors] = useState<ParticipantFieldErrors>({});
  const [addError, setAddError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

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
      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Немає доступу до кімнати</h1>
        <p className="mt-2 mb-6 text-slate-600">
          Для керування кімнатою потрібне секретне посилання організатора з токеном доступу.
        </p>
        <Link
          to="/"
          className="inline-flex items-center justify-center rounded-xl bg-red-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
        >
          Створити нову кімнату
        </Link>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Помилка доступу</h1>
        <div
          role="alert"
          className="mt-4 mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {loadError}
        </div>
        <Link
          to="/"
          className="inline-flex items-center justify-center rounded-xl bg-red-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
        >
          На головну
        </Link>
      </section>
    );
  }

  if (!room) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-slate-600">Завантаження кімнати...</p>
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
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{room.name}</h1>
            <p className="mt-1 text-slate-600">
              {room.budget ? `Бюджет подарунка: ${room.budget}` : 'Бюджет не обмежено'}
            </p>
          </div>
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
              room.isDrawn
                ? 'border border-green-200 bg-green-50 text-green-700'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {room.isDrawn ? 'Розподіл завершено' : 'Збір учасників'}
          </span>
        </div>

        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              <strong>Важливо:</strong> збережіть це посилання організатора, щоб не втратити доступ
              до керування кімнатою.
            </span>
            <button
              type="button"
              onClick={handleCopyAdminLink}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm font-semibold text-amber-900 hover:bg-amber-100"
            >
              {copied ? 'Посилання скопійовано!' : 'Скопіювати посилання'}
            </button>
          </div>
        </div>
      </section>

      {room.isDrawn && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div
            role="status"
            className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
          >
            <strong>Розподіл завершено! Листи надіслано учасникам.</strong>
            {drawResult && (
              <p className="mt-2">
                Успішно надіслано: {drawResult.emailsSent} із {drawResult.totalParticipants}.
                {drawResult.emailsFailed > 0 && (
                  <> Не вдалося надіслати: {drawResult.emailsFailed}.</>
                )}
              </p>
            )}
          </div>
          <p className="mt-3 text-sm text-slate-600">
            Для збереження таємниці результати розподілу не відображаються на цій сторінці — кожен
            учасник отримав свого підопічного на електронну пошту.
          </p>
        </section>
      )}

      {!room.isDrawn && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-bold text-slate-900">Додати учасника</h2>
          <p className="mt-1 mb-5 text-sm text-slate-600">
            Вкажіть імʼя, email для сповіщення та побажання за бажанням.
          </p>

          {addError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {addError}
            </div>
          )}

          <form onSubmit={handleAddParticipant} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="participant-name"
                className="mb-1.5 block text-sm font-semibold text-slate-800"
              >
                Імʼя *
              </label>
              <input
                id="participant-name"
                type="text"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 focus:border-red-600 focus:ring-2 focus:ring-red-600/20 focus:outline-none aria-[invalid=true]:border-red-500"
                placeholder="Наприклад: Олег"
                value={participantName}
                onChange={(e) => setParticipantName(e.target.value)}
                aria-invalid={Boolean(fieldErrors.name)}
                disabled={isAdding}
              />
              {fieldErrors.name && (
                <p role="alert" className="mt-1.5 text-sm text-red-600">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="participant-email"
                className="mb-1.5 block text-sm font-semibold text-slate-800"
              >
                Email *
              </label>
              <input
                id="participant-email"
                type="email"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 focus:border-red-600 focus:ring-2 focus:ring-red-600/20 focus:outline-none aria-[invalid=true]:border-red-500"
                placeholder="oleg@example.com"
                value={participantEmail}
                onChange={(e) => setParticipantEmail(e.target.value)}
                aria-invalid={Boolean(fieldErrors.email)}
                disabled={isAdding}
              />
              {fieldErrors.email && (
                <p role="alert" className="mt-1.5 text-sm text-red-600">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="participant-wishlist"
                className="mb-1.5 block text-sm font-semibold text-slate-800"
              >
                Побажання (необовʼязково)
              </label>
              <input
                id="participant-wishlist"
                type="text"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 focus:border-red-600 focus:ring-2 focus:ring-red-600/20 focus:outline-none aria-[invalid=true]:border-red-500"
                placeholder="Наприклад: книга або теплий плед"
                value={participantWishlist}
                onChange={(e) => setParticipantWishlist(e.target.value)}
                aria-invalid={Boolean(fieldErrors.wishlist)}
                disabled={isAdding}
              />
              {fieldErrors.wishlist && (
                <p role="alert" className="mt-1.5 text-sm text-red-600">
                  {fieldErrors.wishlist}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isAdding}
              className="rounded-xl border border-slate-300 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isAdding ? 'Додавання...' : 'Додати учасника'}
            </button>
          </form>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="mb-4 text-xl font-bold text-slate-900">
          Учасники ({room.participants.length})
        </h2>

        {actionError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {actionError}
          </div>
        )}

        {room.participants.length === 0 ? (
          <p className="text-sm text-slate-600">
            Поки що немає жодного учасника. Додайте щонайменше {MIN_PARTICIPANTS} людей, щоб
            запустити розподіл.
          </p>
        ) : (
          <ul className="space-y-3">
            {room.participants.map((participant) => (
              <li
                key={participant.id}
                className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900">{participant.name}</div>
                  <div className="text-sm break-all text-slate-600">{participant.email}</div>
                  {participant.wishlist && (
                    <div className="mt-1 text-sm text-slate-800">
                      Побажання: {participant.wishlist}
                    </div>
                  )}
                </div>

                {!room.isDrawn && (
                  <button
                    type="button"
                    onClick={() => handleDeleteParticipant(participant.id)}
                    disabled={deletingId === participant.id || isDrawing}
                    className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {deletingId === participant.id ? 'Видалення...' : 'Видалити'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {!room.isDrawn && (
          <div className="mt-6">
            {!showDrawConfirm ? (
              <>
                <button
                  type="button"
                  disabled={!canDraw || isDrawing}
                  onClick={() => setShowDrawConfirm(true)}
                  className="inline-flex items-center justify-center rounded-xl bg-red-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Запустити розподіл
                </button>
                {room.participants.length < MIN_PARTICIPANTS && (
                  <p className="mt-2 text-sm text-slate-600">
                    Для запуску розподілу потрібно мінімум {MIN_PARTICIPANTS} учасники (зараз:{' '}
                    {room.participants.length}).
                  </p>
                )}
              </>
            ) : (
              <div
                className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
                role="dialog"
                aria-label="Підтвердження розподілу"
              >
                <strong>Запустити розподіл зараз?</strong>
                <p className="mt-1.5">
                  Ця дія незворотна: після старту ви не зможете додавати або видаляти учасників, а
                  кожен отримає листа зі своїм підопічним.
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={isDrawing}
                    onClick={handleConfirmDraw}
                    className="rounded-xl bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                  >
                    {isDrawing ? 'Розподіл...' : 'Так, провести розподіл'}
                  </button>
                  <button
                    type="button"
                    disabled={isDrawing}
                    onClick={() => setShowDrawConfirm(false)}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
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
