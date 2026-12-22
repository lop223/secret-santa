import { Crown, Gift, Plus, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../api/client';
import { getRooms, type RoomListItem, type RoomStatus } from '../api/rooms';

const STATUS_META: Record<RoomStatus, { label: string; className: string }> = {
  DRAFT: {
    label: 'Чернетка',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  OPEN: {
    label: 'Відкрита',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  DRAWN: {
    label: 'Завершена',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

export function RoomsListPage() {
  const [rooms, setRooms] = useState<RoomListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    getRooms()
      .then((data) => {
        if (!cancelled) {
          setRooms(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError('Не вдалося завантажити список кімнат.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Кімнати</h1>
          <p className="mt-1 text-sm text-slate-600">
            Кімнати, які ви організували, та ігри, куди вас запросили.
          </p>
        </div>

        <Link
          to="/rooms/new"
          className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-800"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Створити кімнату</span>
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {!rooms && !error && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-600">Завантаження кімнат...</p>
        </section>
      )}

      {rooms && rooms.length === 0 && (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-700">
            <Gift className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">У вас поки що немає кімнат</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
            Створіть власну кімнату або відкрийте запрошення, яке прийшло вам на електронну пошту.
          </p>
          <Link
            to="/rooms/new"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-red-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Створити першу кімнату</span>
          </Link>
        </section>
      )}

      {rooms && rooms.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => {
            const statusMeta = STATUS_META[room.status];

            return (
              <Link
                key={room.id}
                to={`/rooms/${room.id}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:border-red-200 hover:shadow-md"
              >
                {/* Фото кімнати або плейсхолдер */}
                <div className="relative h-40 w-full overflow-hidden bg-gradient-to-br from-red-50 via-rose-50 to-amber-50">
                  {room.imageUrl ? (
                    <img
                      src={room.imageUrl}
                      alt={room.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-red-300">
                      <Gift className="h-12 w-12" aria-hidden="true" />
                    </div>
                  )}

                  {/* Бейджі поверх верхньої частини картки */}
                  <div className="absolute top-3 right-3 left-3 flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold shadow-xs ${
                        room.role === 'ADMIN'
                          ? 'border-purple-200 bg-purple-50 text-purple-800'
                          : 'border-slate-200 bg-white/95 text-slate-700'
                      }`}
                    >
                      {room.role === 'ADMIN' && <Crown className="h-3 w-3" aria-hidden="true" />}
                      <span>{room.role === 'ADMIN' ? 'Адмін' : 'Учасник'}</span>
                    </span>

                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold shadow-xs ${statusMeta.className}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <h2 className="line-clamp-1 text-lg font-bold text-slate-900 group-hover:text-red-700">
                      {room.name}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      {room.budget ? `Бюджет: ${room.budget}` : 'Без обмеження бюджету'}
                    </p>
                  </div>

                  <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        <span>Учасників: {room.participantsCount}</span>
                      </span>
                      {room.status === 'OPEN' && (
                        <span>
                          Підтвердили: {room.confirmedCount}/{room.participantsCount}
                        </span>
                      )}
                    </div>

                    {room.isParticipant &&
                      room.status === 'OPEN' &&
                      room.myStatus === 'PENDING' && (
                        <div className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                          Потрібне ваше підтвердження участі
                        </div>
                      )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
