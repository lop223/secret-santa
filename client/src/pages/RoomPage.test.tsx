import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import * as roomsApi from '../api/rooms';
import { RoomPage } from './RoomPage';

function renderRoomPage(roomId = 'room-1') {
  return render(
    <MemoryRouter initialEntries={[`/rooms/${roomId}`]}>
      <Routes>
        <Route path="/rooms/:id" element={<RoomPage />} />
        <Route path="/rooms" element={<div>Список кімнат</div>} />
        <Route path="/my-assignments" element={<div>Мої підопічні</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

const baseParticipants: roomsApi.RoomParticipant[] = [
  {
    id: 'p1',
    name: 'Олег',
    email: 'oleg@example.com',
    imageUrl: null,
    status: 'PENDING',
    isMe: false,
  },
  {
    id: 'p2',
    name: 'Анна',
    email: 'anna@example.com',
    imageUrl: '/uploads/anna.png',
    status: 'PENDING',
    isMe: false,
  },
];

describe('RoomPage (v2)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows access denied or not found error when getRoom fails', async () => {
    vi.spyOn(roomsApi, 'getRoom').mockRejectedValue(
      new ApiError(403, 'У вас немає доступу до цієї кімнати'),
    );

    renderRoomPage();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'У вас немає доступу до цієї кімнати.',
    );
  });

  it('allows admin in DRAFT to upload photos, add 3rd participant, and publish room', async () => {
    const user = userEvent.setup();

    vi.spyOn(roomsApi, 'getRoom').mockResolvedValue({
      id: 'room-1',
      name: 'Офіс 2026',
      budget: '500 грн',
      imageUrl: null,
      status: 'DRAFT',
      isAdmin: true,
      createdAt: '2026-12-22T10:00:00.000Z',
      participants: baseParticipants,
    });

    const uploadRoomSpy = vi
      .spyOn(roomsApi, 'uploadRoomPhoto')
      .mockResolvedValue({ id: 'room-1', imageUrl: '/uploads/room.png' });

    const addSpy = vi.spyOn(roomsApi, 'addParticipant').mockResolvedValue({
      id: 'p3',
      name: 'Іван',
      email: 'ivan@example.com',
      imageUrl: null,
      status: 'PENDING',
      isMe: false,
    });

    const publishSpy = vi.spyOn(roomsApi, 'publishRoom').mockResolvedValue({
      status: 'OPEN',
      totalParticipants: 3,
      emailsSent: 3,
      emailsFailed: 0,
    });

    renderRoomPage();

    expect(await screen.findByRole('heading', { name: 'Офіс 2026' })).toBeInTheDocument();
    expect(screen.getByText('Адмін')).toBeInTheDocument();
    expect(screen.getByText('Чернетка')).toBeInTheDocument();

    // Обидві кнопки є, але заблоковані при 2 учасниках
    expect(screen.getByRole('button', { name: 'Опублікувати кімнату' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Почати розподіл' })).toBeDisabled();

    // Завантаження фото кімнати
    const roomFile = new File(['png'], 'room.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText(/Додати фото кімнати/i), roomFile);
    await waitFor(() => {
      expect(uploadRoomSpy).toHaveBeenCalledWith('room-1', roomFile);
    });
    expect(await screen.findByAltText('Офіс 2026')).toHaveAttribute('src', '/uploads/room.png');

    // Додавання 3-го учасника
    await user.type(screen.getByLabelText(/Імʼя/i), 'Іван');
    await user.type(screen.getByLabelText(/Email/i), 'Ivan@Example.com');
    await user.click(screen.getByRole('button', { name: 'Додати учасника' }));

    await waitFor(() => {
      expect(addSpy).toHaveBeenCalledWith('room-1', {
        name: 'Іван',
        email: 'ivan@example.com',
      });
    });

    // Тепер «Опублікувати кімнату» активна, а «Почати розподіл» все ще заблокована
    const publishBtn = screen.getByRole('button', { name: 'Опублікувати кімнату' });
    expect(publishBtn).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Почати розподіл' })).toBeDisabled();

    await user.click(publishBtn);
    expect(
      screen.getByRole('dialog', { name: 'Підтвердження публікації кімнати' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Так, опублікувати' }));

    await waitFor(() => {
      expect(publishSpy).toHaveBeenCalledWith('room-1');
    });

    expect(await screen.findByRole('status')).toHaveTextContent('Кімнату опубліковано!');
    expect(screen.queryByRole('button', { name: 'Додати учасника' })).not.toBeInTheDocument();
  });

  it('allows admin in OPEN to delete pending participant and draw when all remaining are CONFIRMED', async () => {
    const user = userEvent.setup();

    vi.spyOn(roomsApi, 'getRoom').mockResolvedValue({
      id: 'room-1',
      name: 'Друзі',
      budget: null,
      imageUrl: null,
      status: 'OPEN',
      isAdmin: true,
      createdAt: '2026-12-22T10:00:00.000Z',
      participants: [
        {
          id: 'p1',
          name: 'Олег',
          email: 'o@ex.com',
          imageUrl: null,
          status: 'CONFIRMED',
          isMe: false,
        },
        {
          id: 'p2',
          name: 'Анна',
          email: 'a@ex.com',
          imageUrl: null,
          status: 'CONFIRMED',
          isMe: false,
        },
        {
          id: 'p3',
          name: 'Іван',
          email: 'i@ex.com',
          imageUrl: null,
          status: 'CONFIRMED',
          isMe: false,
        },
        {
          id: 'p4',
          name: 'Ледачий',
          email: 'l@ex.com',
          imageUrl: null,
          status: 'PENDING',
          isMe: false,
        },
      ],
    });

    const deleteSpy = vi.spyOn(roomsApi, 'deleteParticipant').mockResolvedValue();
    const drawSpy = vi.spyOn(roomsApi, 'drawRoom').mockResolvedValue({
      status: 'DRAWN',
      totalParticipants: 3,
      emailsSent: 3,
      emailsFailed: 0,
    });

    renderRoomPage();

    await screen.findByRole('heading', { name: 'Друзі' });

    // Поки p4 у статусі PENDING — розподіл заблоковано
    expect(screen.getByRole('button', { name: 'Почати розподіл' })).toBeDisabled();

    // Видаляємо непідтвердженого учасника p4
    const listItems = screen.getAllByRole('listitem');
    await user.click(within(listItems[3]).getByRole('button', { name: 'Видалити' }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('room-1', 'p4');
    });

    // Тепер усі 3 підтверджені — розподіл розблоковано
    const drawBtn = screen.getByRole('button', { name: 'Почати розподіл' });
    expect(drawBtn).toBeEnabled();

    await user.click(drawBtn);
    await user.click(screen.getByRole('button', { name: 'Так, почати розподіл' }));

    await waitFor(() => {
      expect(drawSpy).toHaveBeenCalledWith('room-1');
    });

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Розподіл завершено! Листи надіслано учасникам.',
    );
    expect(screen.queryByRole('button', { name: 'Видалити' })).not.toBeInTheDocument();
  });

  it('lets participant view members without admin controls and confirm/edit private wishlist', async () => {
    const user = userEvent.setup();

    vi.spyOn(roomsApi, 'getRoom').mockResolvedValue({
      id: 'room-1',
      name: 'Команда',
      budget: '400 грн',
      imageUrl: null,
      status: 'OPEN',
      isAdmin: false,
      createdAt: '2026-12-22T10:00:00.000Z',
      participants: [
        {
          id: 'p1',
          name: 'Олег',
          imageUrl: null,
          status: 'CONFIRMED',
          isMe: false,
        },
        {
          id: 'p2',
          name: 'Марія',
          email: 'maria@example.com',
          imageUrl: null,
          status: 'PENDING',
          isMe: true,
          wishlist: null,
        },
      ],
    });

    const updateSpy = vi
      .spyOn(roomsApi, 'updateMyParticipation')
      .mockResolvedValueOnce({
        id: 'p2',
        name: 'Марія',
        email: 'maria@example.com',
        imageUrl: null,
        status: 'CONFIRMED',
        isMe: true,
        wishlist: 'Чашка',
      })
      .mockResolvedValueOnce({
        id: 'p2',
        name: 'Марія',
        email: 'maria@example.com',
        imageUrl: null,
        status: 'CONFIRMED',
        isMe: true,
        wishlist: 'Чашка та чай',
      });

    renderRoomPage();

    expect(await screen.findByRole('heading', { name: 'Команда' })).toBeInTheDocument();

    // Звичайний учасник не бачить кнопок адміна
    expect(screen.queryByRole('button', { name: 'Опублікувати кімнату' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Почати розподіл' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Видалити' })).not.toBeInTheDocument();

    // Підтвердження участі та збереження побажання
    const wishlistInput = screen.getByLabelText('Моє побажання');
    await user.type(wishlistInput, 'Чашка');
    await user.click(screen.getByRole('button', { name: 'Підтвердити участь' }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith('room-1', 'Чашка');
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Участь підтверджено!');

    // Редагування побажання після підтвердження
    await user.type(screen.getByLabelText('Моє побажання'), ' та чай');
    await user.click(screen.getByRole('button', { name: 'Оновити побажання' }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith('room-1', 'Чашка та чай');
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Ваше побажання оновлено!');
  });
});
