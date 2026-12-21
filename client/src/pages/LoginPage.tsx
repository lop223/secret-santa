import { KeyRound, Mail, RefreshCw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import * as authApi from '../api/auth';
import { ApiError } from '../api/client';
import { useAuth } from '../context/authContext';
import { requestCodeSchema, verifyCodeSchema } from '../schemas/auth.schema';

interface LocationState {
  from?: string;
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isLoading, setAuthenticatedUser } = useAuth();

  const redirectTo = (location.state as LocationState | null)?.from || '/rooms';

  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoading && user) {
    return <Navigate to={redirectTo} replace />;
  }

  async function handleRequestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldError(null);
    setServerError(null);
    setInfoMessage(null);

    const parsed = requestCodeSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message || 'Некоректний email');
      return;
    }

    setIsSubmitting(true);
    try {
      await authApi.requestOtpCode(parsed.data.email);
      setEmail(parsed.data.email);
      setCode('');
      setStep('code');
      setInfoMessage(
        `Ми надіслали 6-значний код на ${parsed.data.email}. Перевірте пошту (у dev-режимі код також у консолі сервера).`,
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Не вдалося надіслати код. Спробуйте ще раз.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleVerifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldError(null);
    setServerError(null);

    const parsed = verifyCodeSchema.safeParse({ email, code });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message || 'Некоректний код');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await authApi.verifyOtpCode(parsed.data.email, parsed.data.code);
      setAuthenticatedUser(result.user);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Не вдалося перевірити код. Спробуйте ще раз.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResendCode() {
    setFieldError(null);
    setServerError(null);
    setInfoMessage(null);
    setIsSubmitting(true);

    try {
      await authApi.requestOtpCode(email);
      setInfoMessage(`Новий код надіслано на ${email}.`);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Не вдалося повторно надіслати код.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h1 className="text-2xl font-bold text-slate-900">Вхід у «Таємний Санта»</h1>
      <p className="mt-1.5 mb-6 text-sm text-slate-600">
        {step === 'email'
          ? 'Введіть свою електронну пошту — ми надішлемо одноразовий 6-значний код без паролів.'
          : 'Введіть код підтвердження, який прийшов на вашу пошту.'}
      </p>

      {infoMessage && (
        <div
          role="status"
          className="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800"
        >
          {infoMessage}
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {serverError}
        </div>
      )}

      {step === 'email' ? (
        <form onSubmit={handleRequestCode} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Електронна пошта
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3.5 pl-10 text-slate-900 focus:border-red-600 focus:ring-2 focus:ring-red-600/20 focus:outline-none aria-[invalid=true]:border-red-500"
                placeholder="santa@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(fieldError)}
                disabled={isSubmitting}
              />
            </div>
            {fieldError && (
              <p role="alert" className="mt-1.5 text-sm text-red-600">
                {fieldError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-red-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Надсилання коду...' : 'Отримати код'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyCode} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="login-code"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Код підтвердження
            </label>
            <div className="relative">
              <KeyRound
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="login-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3.5 pl-10 font-mono text-lg tracking-widest text-slate-900 focus:border-red-600 focus:ring-2 focus:ring-red-600/20 focus:outline-none aria-[invalid=true]:border-red-500"
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                aria-invalid={Boolean(fieldError)}
                disabled={isSubmitting}
              />
            </div>
            {fieldError && (
              <p role="alert" className="mt-1.5 text-sm text-red-600">
                {fieldError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-red-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Перевірка...' : 'Увійти'}
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-sm">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleResendCode}
              className="inline-flex items-center gap-1.5 font-medium text-red-700 hover:text-red-800 disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Надіслати код ще раз</span>
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                setStep('email');
                setCode('');
                setFieldError(null);
                setServerError(null);
                setInfoMessage(null);
              }}
              className="font-medium text-slate-600 hover:text-slate-900 disabled:opacity-60"
            >
              Змінити email
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
