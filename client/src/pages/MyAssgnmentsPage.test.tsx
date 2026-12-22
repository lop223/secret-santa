import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth';
import { ApiError } from '../api/client';
import * as roomsApi from '../api/rooms';
import { AuthProvider } from '../context/AuthProvider';
import { MyAssignmentsPage } from './MyAssignmentsPage';

function LoginProbe() {
  const location = useLocation();
  const state = location.state as { from?: string } | null;
  return <div>Вхід (from: {state?.from ?? 'none'})</div>;
}

function renderMyAssignments(initialEntry = '/my-assignments') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthProvider>
        <Routes>
          <Route path="/my-assignments" element={<MyAssignmentsPage />} />
          <Route path="/login" element={<LoginProbe />} />
          <Route path="/rooms" element={<div>Список кімнат</div>} />
          <Route path="/rooms/:id" element={<div>Кімната</div>} />
          <Route path="/" element={<div>Головна</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('MyAssignmentsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated user without token to /login', async () => {
    vi.spyOn(authApi, 'getMe').mockResolvedValue(null);

    renderMyAssignments('/my-assignments');

    expect(await screen.findByText('Вхід (from: /my-assignments)')).toBeInTheDocument();
  });

  it('shows empty state when authenticated user has no drawn assignments', async () => {
    vi.spyOn(authApi, 'getMe').mockResolvedValue({ id: 'u1', email: 'oleg@example.com' });
    vi.spyOn(roomsApi, 'getMyAssignments').mockResolvedValue([]);

    renderMyAssignments();

    expect(await screen.findByText('Поки що немає активних призначень')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Перейти до кімнат' })).toHaveAttribute(
      'href',
      '/rooms',
    );
  });

  it('loads assignments, keeps receiver hidden by default, and toggles reveal/hide', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'getMe').mockResolvedValue({ id: 'u1', email: 'oleg@example.com' });
    vi.spyOn(roomsApi, 'getMyAssignments').mockResolvedValue([
      {
        roomId: 'room-1',
        roomName: 'Офіс 2026',
        roomBudget: '500 грн',
        roomImageUrl: '/uploads/office.png',
        receiverName: 'Анна',
        receiverImageUrl: '/uploads/anna.png',
        receiverWishlist: 'Теплі шкарпетки та кава',
      },
      {
        roomId: 'room-2',
        roomName: 'Друзі',
        roomBudget: null,
        roomImageUrl: null,
        receiverName: 'Іван',
        receiverImageUrl: null,
        receiverWishlist: null,
      },
    ]);

    renderMyAssignments();

    expect(await screen.findByText('Офіс 2026')).toBeInTheDocument();
    expect(screen.getByText('Друзі')).toBeInTheDocument();
    expect(screen.getByAltText('Офіс 2026')).toHaveAttribute('src', '/uploads/office.png');

    // Поки не натиснуто — імена підопічних приховані
    expect(screen.queryByText('Анна')).not.toBeInTheDocument();
    expect(screen.queryByText('Іван')).not.toBeInTheDocument();

    const showButtons = screen.getAllByRole('button', { name: 'Показати підопічного' });
    await user.click(showButtons[0]);

    expect(screen.getByText('Анна')).toBeInTheDocument();
    expect(screen.getByAltText('Анна')).toHaveAttribute('src', '/uploads/anna.png');
    expect(screen.getByText(/Теплі шкарпетки та кава/)).toBeInTheDocument();

    // Приховуємо назад
    await user.click(screen.getByRole('button', { name: 'Приховати' }));
    expect(screen.queryByText('Анна')).not.toBeInTheDocument();

    // Друга картка без wishlist
    await user.click(screen.getAllByRole('button', { name: 'Показати підопічного' })[1]);
    expect(screen.getByText('Іван')).toBeInTheDocument();
    expect(screen.getByText(/Учасник не вказав побажань до подарунка/)).toBeInTheDocument();
  });

  it('auto-logs in via ?token=... from email and highlights/reveals target room', async () => {
    vi.spyOn(authApi, 'getMe').mockResolvedValue(null);
    const consumeSpy = vi.spyOn(authApi, 'consumePersonalToken').mockResolvedValue({
      user: { id: 'u1', email: 'oleg@example.com' },
      roomId: 'room-1',
    });
    vi.spyOn(roomsApi, 'getMyAssignments').mockResolvedValue([
      {
        roomId: 'room-1',
        roomName: 'Офіс 2026',
        roomBudget: '500 грн',
        roomImageUrl: null,
        receiverName: 'Анна',
        receiverImageUrl: null,
        receiverWishlist: 'Книга',
      },
    ]);

    renderMyAssignments('/my-assignments?token=secret-personal-token');

    await waitFor(() => {
      expect(consumeSpy).toHaveBeenCalledWith('secret-personal-token');
    });

    // Картка з листа одразу відкрита й підсвічена
    expect(await screen.findByText('За посиланням із листа')).toBeInTheDocument();
    expect(screen.getByText('Анна')).toBeInTheDocument();
    expect(screen.getByText(/Книга/)).toBeInTheDocument();
  });

  it('shows error alert when personal token from URL is invalid', async () => {
    vi.spyOn(authApi, 'getMe').mockResolvedValue(null);
    vi.spyOn(authApi, 'consumePersonalToken').mockRejectedValue(
      new ApiError(404, 'Персональне посилання не знайдено'),
    );

    renderMyAssignments('/my-assignments?token=bad-token');

    expect(await screen.findByRole('alert')).toHaveTextContent('Персональне посилання не знайдено');
    expect(screen.getByRole('link', { name: 'Увійти по email' })).toBeInTheDocument();
  });
});
