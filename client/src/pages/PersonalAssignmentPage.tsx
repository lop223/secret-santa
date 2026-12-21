import { useParams } from 'react-router-dom';

export function PersonalAssignmentPage() {
  const { personalToken } = useParams<{ personalToken: string }>();

  return (
    <section className="card">
      <h1>Твій підопічний</h1>
      <p className="subtitle">Токен доступу: {personalToken}</p>
      <p>Персональна картка учасника буде додана в Issue #8.</p>
    </section>
  );
}
