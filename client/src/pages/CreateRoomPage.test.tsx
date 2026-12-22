import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import * as roomsApi from '../api/rooms';
import { CreateRoomPage } from './CreateRoomPage';

function renderCreateRoomPage() {
  return render(
    <MemoryRouter initialEntries={['/rooms/new']}>
      <Routes>
        <Route path="/rooms/new" element={<CreateRoomPage />} />
        <Route path="/rooms/:id" element={<div>Сторінка кімнати</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CreateRoomPage', () => {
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

  it('creates room without photo and redirects to room page', async () => {
    const user = userEvent.setup();
    const createSpy = vi.spyOn(roomsApi, 'createRoom').mockResolvedValue({
      id: 'room-123',
      name: 'Офіс 2026',
      budget: '500 грн',
      imageUrl: null,
      status: 'DRAFT',
      createdAt: '2026-12-22T10:00:00.000Z',
    });
    const uploadSpy = vi.spyOn(roomsApi, 'uploadRoomPhoto');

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
    expect(uploadSpy).not.toHaveBeenCalled();
    expect(await screen.findByText('Сторінка кімнати')).toBeInTheDocument();
  });

  it('uploads selected room photo after creating room', async () => {
    const user = userEvent.setup();
    vi.spyOn(roomsApi, 'createRoom').mockResolvedValue({
      id: 'room-456',
      name: 'Команда',
      budget: null,
      imageUrl: null,
      status: 'DRAFT',
      createdAt: '2026-12-22T10:00:00.000Z',
    });
    const uploadSpy = vi.spyOn(roomsApi, 'uploadRoomPhoto').mockResolvedValue({
      id: 'room-456',
      imageUrl: '/uploads/room.png',
    });

    renderCreateRoomPage();

    const file = new File(['png-bytes'], 'room.png', { type: 'image/png' });
    await user.type(screen.getByLabelText(/Назва кімнати/i), 'Команда');
    await user.upload(screen.getByLabelText(/Фото кімнати/i), file);
    await user.click(screen.getByRole('button', { name: 'Створити кімнату' }));

    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledWith('room-456', file);
    });
    expect(await screen.findByText('Сторінка кімнати')).toBeInTheDocument();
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
