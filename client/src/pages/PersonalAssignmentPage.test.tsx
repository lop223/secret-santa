import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import * as roomsApi from '../api/rooms';
import { PersonalAssignmentPage } from './PersonalAssignmentPage';

function renderPersonalPage(token = 'valid-personal-token') {
  return render(
    <MemoryRouter initialEntries={[`/my-santa/${token}`]}>
      <Routes>
        <Route path="/my-santa/:personalToken" element={<PersonalAssignmentPage />} />
        <Route path="/" element={<div>Головна</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('PersonalAssignmentPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads assignment, keeps receiver hidden until clicked, then reveals and hides', async () => {
    const user = userEvent.setup();
    const getSpy = vi.spyOn(roomsApi, 'getAssignment').mockResolvedValue({
      room: {
        name: 'Офіс 2026',
        budget: '500 грн',
      },
      participantName: 'Олег',
      receiverName: 'Анна',
      receiverWishlist: 'Теплі шкарпетки та чай',
    });

    renderPersonalPage('token-123');

    expect(screen.getByText('Завантаження вашого результату...')).toBeInTheDocument();

    expect(await screen.findByRole('heading', { name: 'Привіт, Олег!' })).toBeInTheDocument();
    expect(screen.getByText('Офіс 2026')).toBeInTheDocument();
    expect(screen.getByText('Бюджет подарунка: 500 грн')).toBeInTheDocument();

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('token-123');
    });

    // Поки кнопку не натиснуто — ім'я підопічного приховане
    expect(screen.queryByText('Анна')).not.toBeInTheDocument();

    // Відкриваємо результат
    await user.click(screen.getByRole('button', { name: 'Відкрити результат' }));

    expect(screen.getByText('Анна')).toBeInTheDocument();
    expect(screen.getByText(/Теплі шкарпетки та чай/)).toBeInTheDocument();

    // Приховуємо результат назад
    await user.click(screen.getByRole('button', { name: 'Приховати результат' }));
    expect(screen.queryByText('Анна')).not.toBeInTheDocument();
  });

  it('handles missing optional budget and wishlist gracefully', async () => {
    const user = userEvent.setup();
    vi.spyOn(roomsApi, 'getAssignment').mockResolvedValue({
      room: {
        name: 'Друзі',
        budget: null,
      },
      participantName: 'Іван',
      receiverName: 'Марія',
      receiverWishlist: null,
    });

    renderPersonalPage();

    expect(await screen.findByRole('heading', { name: 'Привіт, Іван!' })).toBeInTheDocument();
    expect(screen.getByText('Бюджет подарунка не обмежено')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Відкрити результат' }));

    expect(screen.getByText('Марія')).toBeInTheDocument();
    expect(screen.getByText(/Учасник не вказав побажань до подарунка/)).toBeInTheDocument();
  });

  it('shows 404 error when personal token is invalid', async () => {
    vi.spyOn(roomsApi, 'getAssignment').mockRejectedValue(
      new ApiError(404, 'Персональне посилання не знайдено'),
    );

    renderPersonalPage('unknown-token');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Персональне посилання не знайдено або воно недійсне.',
    );
    expect(screen.getByRole('link', { name: 'На головну' })).toBeInTheDocument();
  });

  it('shows 409 message when draw has not happened yet', async () => {
    vi.spyOn(roomsApi, 'getAssignment').mockRejectedValue(
      new ApiError(409, 'Розподіл у цій кімнаті ще не проведено'),
    );

    renderPersonalPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Розподіл у цій кімнаті ще не проведено.',
    );
  });

  it('shows generic connection error on unexpected failure', async () => {
    vi.spyOn(roomsApi, 'getAssignment').mockRejectedValue(new Error('Network error'));

    renderPersonalPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Не вдалося завантажити результат');
  });
});
