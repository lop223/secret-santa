import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { Layout } from './Layout';

describe('Layout', () => {
  it('renders brand, navigation links, and login button when unauthenticated', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Layout>
          <div>Контент</div>
        </Layout>
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: /Таємний Санта/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Головна' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Кімнати' })).toHaveAttribute('href', '/rooms');
    expect(screen.getByRole('link', { name: 'Мої підопічні' })).toHaveAttribute(
      'href',
      '/my-assignments',
    );
    expect(screen.getByRole('link', { name: 'Увійти' })).toHaveAttribute('href', '/login');
    expect(screen.getByText('Контент')).toBeInTheDocument();
  });

  it('renders user email and triggers onLogout when authenticated', async () => {
    const user = userEvent.setup();
    const onLogout = vi.fn();

    render(
      <MemoryRouter initialEntries={['/rooms']}>
        <Layout userEmail="santa@example.com" onLogout={onLogout}>
          <div>Контент</div>
        </Layout>
      </MemoryRouter>,
    );

    expect(screen.getByText('santa@example.com')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Вийти' }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('toggles mobile navigation menu', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/']}>
        <Layout>
          <div>Контент</div>
        </Layout>
      </MemoryRouter>,
    );

    const toggleBtn = screen.getByRole('button', { name: 'Відкрити меню' });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggleBtn);
    expect(screen.getByRole('button', { name: 'Закрити меню' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('navigation', { name: 'Мобільна навігація' })).toBeInTheDocument();
  });
});
