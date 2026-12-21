import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
      <h1 className="text-2xl font-bold text-slate-900">Сторінку не знайдено</h1>
      <p className="mt-2 mb-6 text-slate-600">
        Перевірте посилання або поверніться на головну сторінку.
      </p>
      <Link
        to="/"
        className="inline-flex items-center justify-center rounded-xl bg-red-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
      >
        На головну
      </Link>
    </section>
  );
}
