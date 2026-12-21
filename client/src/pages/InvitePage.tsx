import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import * as authApi from '../api/auth';
import { ApiError } from '../api/client';
import { useAuth } from '../context/authContext';

function InviteProcessor({ inviteToken }: { inviteToken: string }) {
  const navigate = useNavigate();
  const { setAuthenticatedUser } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    authApi
      .consumeInviteToken(inviteToken)
      .then((res) => {
        if (cancelled) return;
        setAuthenticatedUser(res.user);
        navigate(`/rooms/${res.roomId}`, { replace: true });
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError('Не вдалося активувати запрошення. Спробуйте увійти по email.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [inviteToken, navigate, setAuthenticatedUser]);

  if (error) {
    return (
      <section className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Не вдалося відкрити запрошення</h1>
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
      <p className="text-slate-600">Авторизуємо вас за запрошенням і відкриваємо кімнату...</p>
    </section>
  );
}

export function InvitePage() {
  const { inviteToken } = useParams<{ inviteToken: string }>();

  if (!inviteToken) {
    return (
      <section className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Невірне посилання</h1>
        <div
          role="alert"
          className="mt-4 mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          Відсутній токен запрошення.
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

  return <InviteProcessor key={inviteToken} inviteToken={inviteToken} />;
}
