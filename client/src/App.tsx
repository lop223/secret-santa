import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { CreateRoomPage } from './pages/CreateRoomPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PersonalAssignmentPage } from './pages/PersonalAssignmentPage';
import { RoomPage } from './pages/RoomPage';

export function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<CreateRoomPage />} />
        <Route path="/rooms/:id" element={<RoomPage />} />
        <Route path="/my-santa/:personalToken" element={<PersonalAssignmentPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Layout>
  );
}

export default App;
