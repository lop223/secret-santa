import { useParams } from 'react-router-dom';

export function RoomPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <section className="card">
      <h1>Кімната організатора</h1>
      <p className="subtitle">ID кімнати: {id}</p>
      <p>Керування учасниками та запуск розподілу будуть додані в наступному кроці.</p>
    </section>
  );
}
