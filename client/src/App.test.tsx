import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App routing', () => {
  it('renders header navigation and CreateRoomPage on root route', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByRole('navigation', { name: 'Головна навігація' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Створити кімнату' })).toBeInTheDocument();
  });

  it('renders placeholder pages for new navigation routes', () => {
    render(
      <MemoryRouter initialEntries={['/rooms']}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Кімнати' })).toBeInTheDocument();
  });

  it('renders NotFoundPage for unknown route', () => {
    render(
      <MemoryRouter initialEntries={['/unknown-page']}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Сторінку не знайдено' })).toBeInTheDocument();
  });
});
