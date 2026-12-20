import { useEffect, useState } from 'react';

export function App() {
  const [apiStatus, setApiStatus] = useState<string>('перевірка...');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data: { status: string }) => setApiStatus(data.status))
      .catch(() => setApiStatus('помилка зʼєднання'));
  }, []);

  return (
    <main>
      <h1>Таємний Санта</h1>
      <p>Статус API: {apiStatus}</p>
    </main>
  );
}

export default App;
