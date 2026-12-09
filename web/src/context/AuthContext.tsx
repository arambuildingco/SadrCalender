import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  api,
  clearAuth,
  getStoredUser,
  getTokens,
  login as apiLogin,
  logout as apiLogout,
  setStoredUser,
} from '../lib/api';
import type { AuthUser } from '../lib/types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser());
  const [loading, setLoading] = useState(Boolean(getTokens()));

  const refreshUser = useCallback(async () => {
    if (!getTokens()) {
      setUser(null);
      return;
    }
    try {
      const me = await api<AuthUser>('/api/auth/me');
      setStoredUser(me);
      setUser(me);
    } catch {
      clearAuth();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!getTokens()) {
      setLoading(false);
      return;
    }
    refreshUser().finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [refreshUser]);

  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener('sadr:unauthorized', onUnauthorized);
    return () => window.removeEventListener('sadr:unauthorized', onUnauthorized);
  }, []);

  const signIn = useCallback(async (identifier: string, password: string) => {
    const result = await apiLogin(identifier, password);
    setUser(result.user);
  }, []);

  const signOut = useCallback(async () => {
    await apiLogout();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, signIn, signOut, refreshUser }),
    [user, loading, signIn, signOut, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
