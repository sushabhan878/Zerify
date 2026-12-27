import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { tokenStorage } from '@/lib/storage';
import { ApiError, session } from '@/services/api';
import { AuthService, type AuthResult, type AuthUser } from '@/services/auth.service';

type Status = 'loading' | 'offline' | 'signedOut' | 'signedIn';

interface AuthContextValue {
  status: Status;
  user: AuthUser | null;
  isBrand: boolean;
  /** Set when the server ended the session, so the login screen can explain why. */
  expired: boolean;
  signIn: (result: AuthResult) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  retry: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [expired, setExpired] = useState(false);

  const clear = useCallback(async () => {
    session.setToken(null);
    setUser(null);
    setStatus('signedOut');
    // Nothing from one account may show for the next one.
    queryClient.clear();
    await tokenStorage.clear();
  }, [queryClient]);

  const restore = useCallback(async () => {
    const token = await tokenStorage.get();
    if (!token) return setStatus('signedOut');
    session.setToken(token);
    try {
      setUser(await AuthService.me());
      setStatus('signedIn');
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 404)) await clear();
      else setStatus('offline');
    }
  }, [clear]);

  useEffect(() => {
    session.onUnauthorized(() => {
      setExpired(true);
      void clear();
    });
    void Promise.resolve().then(restore);
    return () => session.onUnauthorized(null);
  }, [clear, restore]);

  const signIn = useCallback(async ({ accessToken, user: next }: AuthResult) => {
    queryClient.clear();
    await tokenStorage.set(accessToken);
    session.setToken(accessToken);
    setExpired(false);
    setUser(next);
    setStatus('signedIn');
  }, [queryClient]);

  const signOut = useCallback(async () => {
    // The server revokes the token; signing out on this phone must work even offline.
    await AuthService.logout().catch(() => undefined);
    setExpired(false);
    await clear();
  }, [clear]);

  const refreshUser = useCallback(async () => setUser(await AuthService.me()), []);
  const retry = useCallback(() => { setStatus('loading'); void restore(); }, [restore]);

  const value = useMemo(
    () => ({ status, user, isBrand: user?.role === 'BRAND', expired, signIn, signOut, refreshUser, retry }),
    [status, user, expired, signIn, signOut, refreshUser, retry],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
