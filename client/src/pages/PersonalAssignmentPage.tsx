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
      <section className="card">
        <h1>Не вдалося відкрити результат</h1>
        <div role="alert" className="alert-error">
          {error}
        </div>
        <Link to="/" className="btn btn-primary">
          На головну
        </Link>
      </section>
    );
  }

  if (!assignment) {
    return (
      <section className="card">
        <p>Завантаження вашого результату...</p>
      </section>
    );
  }

  return (
    <section className="card stack">
      <div>
        <span className="badge">{assignment.room.name}</span>
        <h1 style={{ marginTop: '0.75rem' }}>Привіт, {assignment.participantName}!</h1>
        <p className="subtitle" style={{ marginBottom: 0 }}>
          {assignment.room.budget
            ? `Бюджет подарунка: ${assignment.room.budget}`
            : 'Бюджет подарунка не обмежено'}
        </p>
      </div>

      {!isRevealed ? (
        <div className="privacy-cover">
          <p>
            Переконайтеся, що ніхто не підглядає у ваш екран, і натисніть кнопку нижче, щоб
            дізнатися, для кого ви стали Таємним Сантою.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => setIsRevealed(true)}>
            Відкрити результат
          </button>
        </div>
      ) : (
        <div className="assignment-card" aria-live="polite">
          <p className="assignment-label">Твій підопічний</p>
          <p className="assignment-name">{assignment.receiverName}</p>
          <p className="assignment-wishlist">
            <strong>Побажання:</strong>{' '}
            {assignment.receiverWishlist ?? 'Учасник не вказав побажань до подарунка.'}
          </p>

          <div className="assignment-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsRevealed(false)}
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
      <section className="card">
        <h1>Невірне посилання</h1>
        <div role="alert" className="alert-error">
          Відсутній персональний токен доступу.
        </div>
        <Link to="/" className="btn btn-primary">
          На головну
        </Link>
      </section>
    );
  }

  return <PersonalAssignmentView key={personalToken} personalToken={personalToken} />;
}
