import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { CreateRoomPage } from './pages/CreateRoomPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PersonalAssignmentPage } from './pages/PersonalAssignmentPage';
import { RoomPage } from './pages/RoomPage';

function ComingSoonSection({ title, description }: { title: string; description: string }) {
  return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-slate-600">{description}</p>
    </section>
  );
}

export function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<CreateRoomPage />} />
        <Route
          path="/rooms"
          element={
            <ComingSoonSection
              title="Кімнати"
              description="Список ваших кімнат та запрошень зʼявиться після реалізації авторизації та нового API (Issue #16)."
            />
          }
        />
        <Route path="/rooms/:id" element={<RoomPage />} />
        <Route
          path="/my-assignments"
          element={
            <ComingSoonSection
              title="Мої підопічні"
              description="Усі ваші призначення по кімнатах будуть доступні тут після завершення Issue #18."
            />
          }
        />
        <Route path="/my-santa/:personalToken" element={<PersonalAssignmentPage />} />
        <Route
          path="/login"
          element={
            <ComingSoonSection
              title="Вхід по email"
              description="Форма входу за одноразовим кодом буде додана в Issue #15."
            />
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Layout>
  );
}

export default App;
