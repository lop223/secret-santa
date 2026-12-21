import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section className="card">
      <h1>Сторінку не знайдено</h1>
      <p className="subtitle">Перевірте посилання або поверніться на головну сторінку.</p>
      <Link to="/" className="btn btn-primary">
        На головну
      </Link>
    </section>
  );
}
