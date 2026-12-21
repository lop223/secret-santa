import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth';
import { ApiError } from '../api/client';
import { AuthProvider } from '../context/AuthProvider';
import { LoginPage } from './LoginPage';

function renderLoginPage(initialEntry: string | { pathname: string; state?: unknown } = '/login') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/rooms" element={<div>Сторінка кімнат</div>} />
          <Route path="/my-assignments" element={<div>Мої підопічні</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.spyOn(authApi, 'getMe').mockResolvedValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates email and OTP code, then logs in and redirects to target route', async () => {
    const user = userEvent.setup();
    const requestSpy = vi
      .spyOn(authApi, 'requestOtpCode')
      .mockResolvedValue({ message: 'Код надіслано' });
    const verifySpy = vi.spyOn(authApi, 'verifyOtpCode').mockResolvedValue({
      user: { id: 'u1', email: 'santa@example.com' },
    });

    renderLoginPage({ pathname: '/login', state: { from: '/my-assignments' } });

    // Невалідний email
    await user.type(screen.getByLabelText('Електронна пошта'), 'bad-email');
    await user.click(screen.getByRole('button', { name: 'Отримати код' }));
    expect(await screen.findByText('Введіть коректний email')).toBeInTheDocument();
    expect(requestSpy).not.toHaveBeenCalled();

    // Валідний email
    await user.clear(screen.getByLabelText('Електронна пошта'));
    await user.type(screen.getByLabelText('Електронна пошта'), '  Santa@Example.COM ');
    await user.click(screen.getByRole('button', { name: 'Отримати код' }));

    await waitFor(() => {
      expect(requestSpy).toHaveBeenCalledWith('santa@example.com');
    });

    // Крок 2: невалідний код
    const codeInput = await screen.findByLabelText('Код підтвердження');
    await user.type(codeInput, '123');
    await user.click(screen.getByRole('button', { name: 'Увійти' }));
    expect(await screen.findByText('Код має складатися рівно з 6 цифр')).toBeInTheDocument();
    expect(verifySpy).not.toHaveBeenCalled();

    // Валідний 6-значний код
    await user.clear(codeInput);
    await user.type(codeInput, '482910');
    await user.click(screen.getByRole('button', { name: 'Увійти' }));

    await waitFor(() => {
      expect(verifySpy).toHaveBeenCalledWith('santa@example.com', '482910');
    });

    expect(await screen.findByText('Мої підопічні')).toBeInTheDocument();
  });

  it('shows server error on invalid OTP and supports resending or changing email', async () => {
    const user = userEvent.setup();
    const requestSpy = vi
      .spyOn(authApi, 'requestOtpCode')
      .mockResolvedValue({ message: 'Код надіслано' });
    vi.spyOn(authApi, 'verifyOtpCode').mockRejectedValue(
      new ApiError(401, 'Невірний код підтвердження'),
    );

    renderLoginPage();

    await user.type(screen.getByLabelText('Електронна пошта'), 'oleg@example.com');
    await user.click(screen.getByRole('button', { name: 'Отримати код' }));

    const codeInput = await screen.findByLabelText('Код підтвердження');
    await user.type(codeInput, '000000');
    await user.click(screen.getByRole('button', { name: 'Увійти' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Невірний код підтвердження');

    await user.click(screen.getByRole('button', { name: 'Надіслати код ще раз' }));
    expect(requestSpy).toHaveBeenCalledTimes(2);
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Новий код надіслано на oleg@example.com.',
    );

    await user.click(screen.getByRole('button', { name: 'Змінити email' }));
    expect(await screen.findByLabelText('Електронна пошта')).toBeInTheDocument();
  });
});
