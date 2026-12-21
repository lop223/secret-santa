import { Route, Routes, useNavigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { useAuth } from './context/authContext';
import { AuthProvider } from './context/AuthProvider';
import { CreateRoomPage } from './pages/CreateRoomPage';
import { InvitePage } from './pages/InvitePage';
import { LoginPage } from './pages/LoginPage';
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

function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <Layout userEmail={user?.email ?? null} onLogout={handleLogout}>
      <Routes>
        <Route path="/" element={<CreateRoomPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/invite/:inviteToken" element={<InvitePage />} />

        <Route element={<ProtectedRoute />}>
          <Route
            path="/rooms"
            element={
              <ComingSoonSection
                title="Кімнати"
                description="Список ваших кімнат та запрошень зʼявиться у наступному кроці (Issue #16)."
              />
            }
          />
          <Route
            path="/my-assignments"
            element={
              <ComingSoonSection
                title="Мої підопічні"
                description="Усі ваші призначення по кімнатах будуть доступні тут після завершення Issue #18."
              />
            }
          />
        </Route>

        <Route path="/rooms/:id" element={<RoomPage />} />
        <Route path="/my-santa/:personalToken" element={<PersonalAssignmentPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Layout>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

export default App;
