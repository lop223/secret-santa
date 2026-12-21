import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import * as roomsApi from '../api/rooms';
import { getAdminToken } from '../lib/adminTokenStorage';
import { CreateRoomPage } from './CreateRoomPage';

function renderCreateRoomPage() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<CreateRoomPage />} />
        <Route path="/rooms/:id" element={<div>Сторінка кімнати</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CreateRoomPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows validation error when submitting empty room name', async () => {
    const user = userEvent.setup();
    const createSpy = vi.spyOn(roomsApi, 'createRoom');

    renderCreateRoomPage();

    await user.click(screen.getByRole('button', { name: 'Створити кімнату' }));

    expect(await screen.findByText('Назва кімнати є обовʼязковою')).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('submits valid room data, saves adminToken, and navigates to room page', async () => {
    const user = userEvent.setup();
    const createSpy = vi.spyOn(roomsApi, 'createRoom').mockResolvedValue({
      id: 'room-123',
      name: 'Офіс 2026',
      budget: '500 грн',
      isDrawn: false,
      adminToken: 'secret-admin-token',
      createdAt: '2026-12-21T10:00:00.000Z',
    });

    renderCreateRoomPage();

    await user.type(screen.getByLabelText(/Назва кімнати/i), '  Офіс 2026  ');
    await user.type(screen.getByLabelText(/Бюджет подарунка/i), '  500 грн  ');
    await user.click(screen.getByRole('button', { name: 'Створити кімнату' }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        name: 'Офіс 2026',
        budget: '500 грн',
      });
    });

    expect(await screen.findByText('Сторінка кімнати')).toBeInTheDocument();
    expect(getAdminToken('room-123')).toBe('secret-admin-token');
  });

  it('displays server error when API request fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(roomsApi, 'createRoom').mockRejectedValue(
      new ApiError(500, 'Помилка створення кімнати'),
    );

    renderCreateRoomPage();

    await user.type(screen.getByLabelText(/Назва кімнати/i), 'Друзі');
    await user.click(screen.getByRole('button', { name: 'Створити кімнату' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Помилка створення кімнати');
  });
});
