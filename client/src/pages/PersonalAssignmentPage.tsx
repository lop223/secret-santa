import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { getAssignment, type PersonalAssignment } from '../api/rooms';

interface PersonalAssignmentViewProps {
  personalToken: string;
}

function PersonalAssignmentView({ personalToken }: PersonalAssignmentViewProps) {
  const [assignment, setAssignment] = useState<PersonalAssignment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRevealed, setIsRevealed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getAssignment(personalToken)
      .then((data) => {
        if (!cancelled) {
          setAssignment(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError) {
          if (err.status === 404) {
            setError('Персональне посилання не знайдено або воно недійсне.');
          } else if (err.status === 409) {
            setError(
              'Розподіл у цій кімнаті ще не проведено. Поверніться пізніше після запуску жеребкування організатором.',
            );
          } else {
            setError(err.message);
          }
        } else {
          setError('Не вдалося завантажити результат. Перевірте зʼєднання та спробуйте ще раз.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [personalToken]);

  if (error) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Не вдалося відкрити результат</h1>
        <div
          role="alert"
          className="mt-4 mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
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

  if (!assignment) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-slate-600">Завантаження вашого результату...</p>
      </section>
    );
  }

  return (
    <section className="mx-auto flex max-w-2xl flex-col gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div>
        <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
          {assignment.room.name}
        </span>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">
          Привіт, {assignment.participantName}!
        </h1>
        <p className="mt-1 text-slate-600">
          {assignment.room.budget
            ? `Бюджет подарунка: ${assignment.room.budget}`
            : 'Бюджет подарунка не обмежено'}
        </p>
      </div>

      {!isRevealed ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 px-5 py-7 text-center">
          <p className="mb-4 text-sm text-slate-600">
            Переконайтеся, що ніхто не підглядає у ваш екран, і натисніть кнопку нижче, щоб
            дізнатися, для кого ви стали Таємним Сантою.
          </p>
          <button
            type="button"
            onClick={() => setIsRevealed(true)}
            className="rounded-xl bg-red-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
          >
            Відкрити результат
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6" aria-live="polite">
          <p className="text-xs font-bold tracking-wider text-red-800 uppercase">Твій підопічний</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{assignment.receiverName}</p>
          <p className="mt-3 text-sm whitespace-pre-wrap text-slate-800">
            <strong>Побажання:</strong>{' '}
            {assignment.receiverWishlist ?? 'Учасник не вказав побажань до подарунка.'}
          </p>

          <div className="mt-5">
            <button
              type="button"
              onClick={() => setIsRevealed(false)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Приховати результат
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export function PersonalAssignmentPage() {
  const { personalToken } = useParams<{ personalToken: string }>();

  if (!personalToken) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Невірне посилання</h1>
        <div
          role="alert"
          className="mt-4 mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          Відсутній персональний токен доступу.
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

  return <PersonalAssignmentView key={personalToken} personalToken={personalToken} />;
}
