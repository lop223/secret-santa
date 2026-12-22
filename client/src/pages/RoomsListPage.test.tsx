import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import * as roomsApi from '../api/rooms';
import { RoomsListPage } from './RoomsListPage';

function renderRoomsList() {
  return render(
    <MemoryRouter initialEntries={['/rooms']}>
      <Routes>
        <Route path="/rooms" element={<RoomsListPage />} />
        <Route path="/rooms/:id" element={<div>Деталі кімнати</div>} />
        <Route path="/rooms/new" element={<div>Нова кімната</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('RoomsListPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders empty state when user has no rooms', async () => {
    vi.spyOn(roomsApi, 'getRooms').mockResolvedValue([]);

    renderRoomsList();

    expect(await screen.findByText('У вас поки що немає кімнат')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Створити першу кімнату/i })).toHaveAttribute(
      'href',
      '/rooms/new',
    );
  });

  it('renders rooms with role and status badges and opens room on click', async () => {
    const user = userEvent.setup();

    vi.spyOn(roomsApi, 'getRooms').mockResolvedValue([
      {
        id: 'room-1',
        name: 'Офіс 2026',
        budget: '500 грн',
        imageUrl: '/uploads/office.png',
        status: 'DRAFT',
        role: 'ADMIN',
        isParticipant: false,
        myStatus: null,
        participantsCount: 2,
        confirmedCount: 0,
        createdAt: '2026-12-22T10:00:00.000Z',
      },
      {
        id: 'room-2',
        name: 'Друзі',
        budget: null,
        imageUrl: null,
        status: 'OPEN',
        role: 'PARTICIPANT',
        isParticipant: true,
        myStatus: 'PENDING',
        participantsCount: 4,
        confirmedCount: 2,
        createdAt: '2026-12-22T09:00:00.000Z',
      },
      {
        id: 'room-3',
        name: 'Сімʼя',
        budget: '1000 грн',
        imageUrl: null,
        status: 'DRAWN',
        role: 'PARTICIPANT',
        isParticipant: true,
        myStatus: 'CONFIRMED',
        participantsCount: 5,
        confirmedCount: 5,
        createdAt: '2026-12-22T08:00:00.000Z',
      },
    ]);

    renderRoomsList();

    expect(await screen.findByText('Офіс 2026')).toBeInTheDocument();
    expect(screen.getByAltText('Офіс 2026')).toHaveAttribute('src', '/uploads/office.png');
    expect(screen.getByText('Адмін')).toBeInTheDocument();
    expect(screen.getAllByText('Учасник')).toHaveLength(2);

    expect(screen.getByText('Чернетка')).toBeInTheDocument();
    expect(screen.getByText('Відкрита')).toBeInTheDocument();
    expect(screen.getByText('Завершена')).toBeInTheDocument();
    expect(screen.getByText('Потрібне ваше підтвердження участі')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /Офіс 2026/i }));
    expect(await screen.findByText('Деталі кімнати')).toBeInTheDocument();
  });

  it('displays error alert when loading rooms fails', async () => {
    vi.spyOn(roomsApi, 'getRooms').mockRejectedValue(
      new ApiError(500, 'Помилка завантаження кімнат'),
    );

    renderRoomsList();

    expect(await screen.findByRole('alert')).toHaveTextContent('Помилка завантаження кімнат');
  });
});
