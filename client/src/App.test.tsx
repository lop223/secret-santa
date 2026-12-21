import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from './api/auth';
import { App } from './App';

describe('App routing', () => {
  beforeEach(() => {
    vi.spyOn(authApi, 'getMe').mockResolvedValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders header navigation and CreateRoomPage on root route', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByRole('navigation', { name: 'Головна навігація' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Створити кімнату' })).toBeInTheDocument();
  });

  it('redirects unauthenticated user from /rooms to /login', async () => {
    render(
      <MemoryRouter initialEntries={['/rooms']}>
        <App />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Вхід у «Таємний Санта»' }),
    ).toBeInTheDocument();
  });

  it('renders NotFoundPage for unknown route', async () => {
    render(
      <MemoryRouter initialEntries={['/unknown-page']}>
        <App />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Сторінку не знайдено' }),
    ).toBeInTheDocument();
  });
});
