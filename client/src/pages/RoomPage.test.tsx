import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import * as roomsApi from '../api/rooms';
import { saveAdminToken } from '../lib/adminTokenStorage';
import { RoomPage } from './RoomPage';

function renderRoomPage(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/rooms/:id" element={<RoomPage />} />
        <Route path="/" element={<div>Головна</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

const sampleParticipants: roomsApi.Participant[] = [
  {
    id: 'p1',
    name: 'Олег',
    email: 'oleg@example.com',
    wishlist: 'Кава',
    createdAt: '2026-12-21T10:00:00.000Z',
  },
  {
    id: 'p2',
    name: 'Анна',
    email: 'anna@example.com',
    wishlist: null,
    createdAt: '2026-12-21T10:01:00.000Z',
  },
];

describe('RoomPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows access error when adminToken is missing', () => {
    const getSpy = vi.spyOn(roomsApi, 'getRoom');

    renderRoomPage('/rooms/room-1');

    expect(screen.getByRole('heading', { name: 'Немає доступу до кімнати' })).toBeInTheDocument();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('shows error message when getRoom returns 403', async () => {
    vi.spyOn(roomsApi, 'getRoom').mockRejectedValue(
      new ApiError(403, 'Невірний токен адміністратора'),
    );

    renderRoomPage('/rooms/room-1?token=bad-token');

    expect(await screen.findByRole('alert')).toHaveTextContent('Доступ заборонено');
  });

  it('disables draw button when fewer than 3 participants exist and supports adding/deleting', async () => {
    const user = userEvent.setup();

    vi.spyOn(roomsApi, 'getRoom').mockResolvedValue({
      id: 'room-1',
      name: 'Офіс 2026',
      budget: '500 грн',
      isDrawn: false,
      createdAt: '2026-12-21T10:00:00.000Z',
      participants: sampleParticipants,
    });

    const addSpy = vi.spyOn(roomsApi, 'addParticipant').mockResolvedValue({
      id: 'p3',
      name: 'Іван',
      email: 'ivan@example.com',
      wishlist: 'Шкарпетки',
      createdAt: '2026-12-21T10:02:00.000Z',
    });

    const deleteSpy = vi.spyOn(roomsApi, 'deleteParticipant').mockResolvedValue();

    renderRoomPage('/rooms/room-1?token=valid-token');

    expect(await screen.findByRole('heading', { name: 'Офіс 2026' })).toBeInTheDocument();
    expect(screen.getByText(/Учасники \(2\)/)).toBeInTheDocument();

    const drawBtn = screen.getByRole('button', { name: 'Запустити розподіл' });
    expect(drawBtn).toBeDisabled();
    expect(screen.getByText(/мінімум 3 учасники/i)).toBeInTheDocument();

    // Валідація порожньої форми
    await user.click(screen.getByRole('button', { name: 'Додати учасника' }));
    expect(await screen.findByText(`Ім'я учасника є обов'язковим!`)).toBeInTheDocument();
    expect(addSpy).not.toHaveBeenCalled();

    // Додавання 3-го учасника
    await user.type(screen.getByLabelText(/Імʼя/i), 'Іван');
    await user.type(screen.getByLabelText(/Email/i), 'Ivan@Example.com');
    await user.type(screen.getByLabelText(/Побажання/i), 'Шкарпетки');
    await user.click(screen.getByRole('button', { name: 'Додати учасника' }));

    await waitFor(() => {
      expect(addSpy).toHaveBeenCalledWith('room-1', 'valid-token', {
        name: 'Іван',
        email: 'ivan@example.com',
        wishlist: 'Шкарпетки',
      });
    });

    expect(await screen.findByText(/Учасники \(3\)/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Запустити розподіл' })).toBeEnabled();

    // Видалення 1-го учасника
    const listItems = screen.getAllByRole('listitem');
    const firstDeleteBtn = within(listItems[0]).getByRole('button', { name: 'Видалити' });
    await user.click(firstDeleteBtn);

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('room-1', 'valid-token', 'p1');
    });
    expect(await screen.findByText(/Учасники \(2\)/)).toBeInTheDocument();
  });

  it('displays server error on duplicate participant email', async () => {
    const user = userEvent.setup();
    saveAdminToken('room-1', 'saved-token');

    vi.spyOn(roomsApi, 'getRoom').mockResolvedValue({
      id: 'room-1',
      name: 'Офіс 2026',
      budget: null,
      isDrawn: false,
      createdAt: '2026-12-21T10:00:00.000Z',
      participants: sampleParticipants,
    });

    vi.spyOn(roomsApi, 'addParticipant').mockRejectedValue(
      new ApiError(409, 'Учасник із таким email вже доданий до цієї кімнати'),
    );

    renderRoomPage('/rooms/room-1');

    await screen.findByRole('heading', { name: 'Офіс 2026' });

    await user.type(screen.getByLabelText(/Імʼя/i), 'Олег 2');
    await user.type(screen.getByLabelText(/Email/i), 'oleg@example.com');
    await user.click(screen.getByRole('button', { name: 'Додати учасника' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Учасник із таким email вже доданий до цієї кімнати',
    );
  });

  it('confirms and runs draw, then hides add form and delete buttons', async () => {
    const user = userEvent.setup();

    vi.spyOn(roomsApi, 'getRoom').mockResolvedValue({
      id: 'room-1',
      name: 'Друзі',
      budget: '300 грн',
      isDrawn: false,
      createdAt: '2026-12-21T10:00:00.000Z',
      participants: [
        ...sampleParticipants,
        {
          id: 'p3',
          name: 'Іван',
          email: 'ivan@example.com',
          wishlist: null,
          createdAt: '2026-12-21T10:02:00.000Z',
        },
      ],
    });

    const drawSpy = vi.spyOn(roomsApi, 'drawRoom').mockResolvedValue({
      isDrawn: true,
      totalParticipants: 3,
      emailsSent: 3,
      emailsFailed: 0,
    });

    renderRoomPage('/rooms/room-1?token=valid-token');

    await screen.findByRole('heading', { name: 'Друзі' });

    await user.click(screen.getByRole('button', { name: 'Запустити розподіл' }));
    expect(screen.getByRole('dialog', { name: 'Підтвердження розподілу' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Так, провести розподіл' }));

    await waitFor(() => {
      expect(drawSpy).toHaveBeenCalledWith('room-1', 'valid-token');
    });

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Розподіл завершено! Листи надіслано учасникам.',
    );
    expect(screen.getByText(/Успішно надіслано: 3 із 3/)).toBeInTheDocument();

    // Форма додавання та кнопки видалення приховані
    expect(screen.queryByRole('button', { name: 'Додати учасника' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Видалити' })).not.toBeInTheDocument();
  });
});
