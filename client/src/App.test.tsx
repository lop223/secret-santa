import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

describe('App', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        json: async () => ({ status: 'ok' }),
      }),
    );
  });

  it('renders heading and fetches API status', async () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Таємний Санта' })).toBeInTheDocument();
    expect(await screen.findByText(/Статус API: ok/)).toBeInTheDocument();
  });
});
