import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { HomePage } from './HomePage';

describe('HomePage', () => {
  it('renders app description, steps, and create room links', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', {
        name: /Організуй «Таємного Санту» для друзів, сімʼї чи команди/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Як усе працює' })).toBeInTheDocument();

    const createLinks = screen.getAllByRole('link', { name: /Створити кімнату/i });
    expect(createLinks.length).toBeGreaterThanOrEqual(2);
    for (const link of createLinks) {
      expect(link).toHaveAttribute('href', '/rooms/new');
    }
  });
});
