import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as authApi from '../api/auth';
import type { AuthUser } from '../api/auth';
import { AuthContext } from './authContext';

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const authEpochRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const epoch = authEpochRef.current;

    authApi
      .getMe()
      .then((loadedUser) => {
        if (!cancelled && authEpochRef.current === epoch) {
          setUser(loadedUser);
        }
      })
      .catch(() => {
        if (!cancelled && authEpochRef.current === epoch) {
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled && authEpochRef.current === epoch) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const setAuthenticatedUser = useCallback((nextUser: AuthUser | null) => {
    authEpochRef.current += 1;
    setUser(nextUser);
    setIsLoading(false);
  }, []);

  const refreshUser = useCallback(async () => {
    const epoch = ++authEpochRef.current;
    try {
      const loaded = await authApi.getMe();
      if (authEpochRef.current === epoch) {
        setUser(loaded);
      }
      return loaded;
    } catch {
      if (authEpochRef.current === epoch) {
        setUser(null);
      }
      return null;
    }
  }, []);

  const logout = useCallback(async () => {
    authEpochRef.current += 1;
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setIsLoading(false);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      setAuthenticatedUser,
      refreshUser,
      logout,
    }),
    [user, isLoading, setAuthenticatedUser, refreshUser, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
