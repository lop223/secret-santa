import { Eye, EyeOff, Gift, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import * as authApi from '../api/auth';
import { ApiError } from '../api/client';
import { getMyAssignments, type MyAssignmentItem } from '../api/rooms';
import { useAuth } from '../context/authContext';

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

interface TokenAutoLoginViewProps {
  personalToken: string;
  onAuthenticated: (roomId: string) => void;
}

function TokenAutoLoginView({ personalToken, onAuthenticated }: TokenAutoLoginViewProps) {
  const { setAuthenticatedUser } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    authApi
      .consumePersonalToken(personalToken)
      .then((res) => {
        if (cancelled) return;
        setAuthenticatedUser(res.user);
        onAuthenticated(res.roomId);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError('Не вдалося відкрити персональне посилання. Спробуйте увійти по email.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [personalToken, onAuthenticated, setAuthenticatedUser]);

  if (error) {
    return (
      <section className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Не вдалося відкрити результат</h1>
        <div
          role="alert"
          className="mt-4 mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/login"
            className="inline-flex items-center justify-center rounded-xl bg-red-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
          >
            Увійти по email
          </Link>
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            На головну
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-sm text-slate-600">
        Авторизуємо вас за посиланням із листа та завантажуємо результат...
      </p>
    </section>
  );
}

function AssignmentsFeed({ highlightedRoomId }: { highlightedRoomId: string | null }) {
  const [assignments, setAssignments] = useState<MyAssignmentItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revealedRoomIds, setRevealedRoomIds] = useState<Set<string>>(() =>
    highlightedRoomId ? new Set([highlightedRoomId]) : new Set(),
  );

  useEffect(() => {
    let cancelled = false;

    getMyAssignments()
      .then((data) => {
        if (!cancelled) {
          setAssignments(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof ApiError ? err.message : 'Не вдалося завантажити ваші призначення.',
        );
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function toggleReveal(roomId: string) {
    setRevealedRoomIds((prev) => {
      const next = new Set(prev);
      if (next.has(roomId)) {
        next.delete(roomId);
      } else {
        next.add(roomId);
      }
      return next;
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <Sparkles className="h-6 w-6 text-red-700" aria-hidden="true" />
          <span>Мої підопічні</span>
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Тут зібрані всі кімнати із завершеним жеребкуванням, де ви берете участь. Лише ви бачите
          ці дані.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {!assignments && !error && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-600">Завантаження ваших призначень...</p>
        </section>
      )}

      {assignments && assignments.length === 0 && (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-700">
            <Gift className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">Поки що немає активних призначень</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
            Коли в одній із ваших кімнат завершиться розподіл, тут зʼявиться імʼя та побажання
            людини, якій ви готуєте подарунок.
          </p>
          <Link
            to="/rooms"
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-red-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
          >
            Перейти до кімнат
          </Link>
        </section>
      )}

      {assignments && assignments.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2">
          {assignments.map((item) => {
            const isRevealed = revealedRoomIds.has(item.roomId);
            const isHighlighted = item.roomId === highlightedRoomId;

            return (
              <article
                key={item.roomId}
                className={`flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm ${
                  isHighlighted ? 'border-red-400 ring-2 ring-red-500/20' : 'border-slate-200'
                }`}
              >
                {/* Шапка картки з фото кімнати */}
                <div className="relative h-36 w-full bg-gradient-to-br from-red-50 via-rose-50 to-amber-50">
                  {item.roomImageUrl ? (
                    <img
                      src={item.roomImageUrl}
                      alt={item.roomName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-red-300">
                      <Gift className="h-10 w-10" aria-hidden="true" />
                    </div>
                  )}

                  {isHighlighted && (
                    <span className="absolute top-3 left-3 rounded-full bg-red-700 px-2.5 py-0.5 text-xs font-semibold text-white shadow-xs">
                      За посиланням із листа
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{item.roomName}</h2>
                      <p className="mt-0.5 text-sm text-slate-600">
                        {item.roomBudget ? `Бюджет: ${item.roomBudget}` : 'Без обмеження бюджету'}
                      </p>
                    </div>
                    <Link
                      to={`/rooms/${item.roomId}`}
                      className="text-xs font-semibold text-red-700 hover:text-red-800"
                    >
                      До кімнати →
                    </Link>
                  </div>

                  {!isRevealed ? (
                    <div className="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-5 text-center">
                      <p className="mb-3 text-xs text-slate-600">
                        Переконайтеся, що ніхто не підглядає в екран.
                      </p>
                      <button
                        type="button"
                        onClick={() => toggleReveal(item.roomId)}
                        className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        <span>Показати підопічного</span>
                      </button>
                    </div>
                  ) : (
                    <div
                      className="rounded-xl border border-red-200 bg-red-50/70 p-4"
                      aria-live="polite"
                    >
                      <p className="text-xs font-bold tracking-wider text-red-800 uppercase">
                        Ти даруєш подарунок
                      </p>

                      <div className="mt-2.5 flex items-center gap-3">
                        {item.receiverImageUrl ? (
                          <img
                            src={item.receiverImageUrl}
                            alt={item.receiverName}
                            className="h-12 w-12 shrink-0 rounded-full border border-red-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-200 text-sm font-bold text-red-900">
                            {getInitials(item.receiverName)}
                          </div>
                        )}
                        <div className="text-xl font-bold text-slate-900">{item.receiverName}</div>
                      </div>

                      <p className="mt-3 text-sm whitespace-pre-wrap text-slate-800">
                        <strong>Побажання:</strong>{' '}
                        {item.receiverWishlist ?? 'Учасник не вказав побажань до подарунка.'}
                      </p>

                      <button
                        type="button"
                        onClick={() => toggleReveal(item.roomId)}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Приховати</span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function MyAssignmentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isLoading: isAuthLoading } = useAuth();
  const [highlightedRoomId, setHighlightedRoomId] = useState<string | null>(null);

  const urlToken = searchParams.get('token')?.trim() || null;

  const handleAuthenticated = useCallback(
    (roomId: string) => {
      setHighlightedRoomId(roomId);
      setSearchParams({}, { replace: true });
    },
    [setSearchParams],
  );

  if (urlToken) {
    return (
      <TokenAutoLoginView
        key={urlToken}
        personalToken={urlToken}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (isAuthLoading) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm text-slate-600">Перевірка авторизації...</p>
      </section>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: '/my-assignments' }} />;
  }

  return <AssignmentsFeed highlightedRoomId={highlightedRoomId} />;
}
