import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth';
import { ApiError } from '../api/client';
import { AuthProvider } from '../context/AuthProvider';
import { InvitePage } from './InvitePage';

function renderInvitePage(token = 'invite-abc') {
  return render(
    <MemoryRouter initialEntries={[`/invite/${token}`]}>
      <AuthProvider>
        <Routes>
          <Route path="/invite/:inviteToken" element={<InvitePage />} />
          <Route path="/rooms/:id" element={<div>Кімната відкрита</div>} />
          <Route path="/login" element={<div>Сторінка входу</div>} />
          <Route path="/" element={<div>Головна</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('InvitePage', () => {
  beforeEach(() => {
    vi.spyOn(authApi, 'getMe').mockResolvedValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('auto-logs in via inviteToken and redirects to room page', async () => {
    const consumeSpy = vi.spyOn(authApi, 'consumeInviteToken').mockResolvedValue({
      user: { id: 'u1', email: 'guest@example.com' },
      roomId: 'room-42',
    });

    renderInvitePage('valid-invite-token');

    await waitFor(() => {
      expect(consumeSpy).toHaveBeenCalledWith('valid-invite-token');
    });

    expect(await screen.findByText('Кімната відкрита')).toBeInTheDocument();
  });

  it('displays error message when invite token is invalid or room is draft', async () => {
    vi.spyOn(authApi, 'consumeInviteToken').mockRejectedValue(
      new ApiError(404, 'Запрошення не знайдено або кімната ще не опублікована'),
    );

    renderInvitePage('bad-token');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Запрошення не знайдено або кімната ще не опублікована',
    );
    expect(screen.getByRole('link', { name: 'Увійти по email' })).toBeInTheDocument();
  });
});
