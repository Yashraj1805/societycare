import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { api, REALTIME, setUnauthorizedHandler, tokenStore } from './api';
import type { Notification, SocietyRef, User } from './types';

interface Session {
  user: User;
  society: SocietyRef | null;
}

interface AuthCtx {
  session: Session | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<Session>;
  logout: () => void;
  refresh: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    // api() reads the token synchronously, so the logout call is sent with it before we clear it.
    if (tokenStore.get()) api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    tokenStore.clear();
    setSession(null);
    qc.clear();
  }, [qc]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      tokenStore.clear();
      setSession(null);
      qc.clear();
      toast.error('Your session has ended. Please sign in again.');
    });
  }, [qc]);

  const refresh = useCallback(async () => {
    const s = await api<Session>('/auth/me');
    setSession(s);
  }, []);

  // Session persistence: restore from the stored token on page load.
  useEffect(() => {
    if (!tokenStore.get()) {
      setLoading(false);
      return;
    }
    refresh()
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, [refresh]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api<Session & { token: string }>('/auth/login', { body: { email, password } });
      tokenStore.set(res.token);
      qc.clear();
      const s = { user: res.user, society: res.society };
      setSession(s);
      return s;
    },
    [qc],
  );

  // Realtime: authenticated socket that pushes notifications and complaint updates.
  useEffect(() => {
    const token = tokenStore.get();
    if (!session || !token || !REALTIME) return;
    const socket: Socket = io({ auth: { token }, transports: ['websocket', 'polling'] });
    socket.on('notification', (n: Notification) => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      toast(n.title, { description: n.message });
    });
    socket.on('complaint:updated', () => {
      qc.invalidateQueries({ queryKey: ['complaints'] });
      qc.invalidateQueries({ queryKey: ['complaint'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      qc.invalidateQueries({ queryKey: ['activity'] });
    });
    return () => {
      socket.disconnect();
    };
  }, [session?.user.id, qc]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo(() => ({ session, loading, login, logout, refresh }), [session, loading, login, logout, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth outside provider');
  return c;
}

export function useUser() {
  const { session } = useAuth();
  if (!session) throw new Error('No session');
  return session.user;
}
