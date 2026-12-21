import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth';
import { AuthProvider } from '../context/AuthProvider';
import { ProtectedRoute } from './ProtectedRoute';

function LoginLocationProbe() {
  const location = useLocation();
  const state = location.state as { from?: string } | null;
  return <div>Вхід (from: {state?.from ?? 'none'})</div>;
}

describe('ProtectedRoute', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated users to /login with original path', async () => {
    vi.spyOn(authApi, 'getMe').mockResolvedValue(null);

    render(
      <MemoryRouter initialEntries={['/rooms?filter=open']}>
        <AuthProvider>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/rooms" element={<div>Приватний список кімнат</div>} />
            </Route>
            <Route path="/login" element={<LoginLocationProbe />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Вхід (from: /rooms?filter=open)')).toBeInTheDocument();
    expect(screen.queryByText('Приватний список кімнат')).not.toBeInTheDocument();
  });

  it('renders protected content for authenticated users', async () => {
    vi.spyOn(authApi, 'getMe').mockResolvedValue({ id: 'u1', email: 'user@example.com' });

    render(
      <MemoryRouter initialEntries={['/rooms']}>
        <AuthProvider>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/rooms" element={<div>Приватний список кімнат</div>} />
            </Route>
            <Route path="/login" element={<div>Сторінка входу</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Приватний список кімнат')).toBeInTheDocument();
  });
});
