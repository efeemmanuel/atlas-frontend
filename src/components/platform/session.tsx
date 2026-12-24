/** Who runs Atlas: the platform admin signed in, and how their own screens look (kept on this device). */
'use client';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { applyBusiness, applyMode, Mode, motionAllowed, Theme } from '@/lib/appearance';

interface PlatformSession {
  admin: { id: string; fullName: string; email: string; roles: string[]; isSuper: boolean; can: string[] };
  /** Whether their platform roles allow this (keys from GET /platform/permissions). */
  can: (permission: string) => boolean;
  mode: Mode;
  setMode: (m: Mode) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  motion: boolean;
  signOut: () => Promise<void>;
}
const Ctx = createContext<PlatformSession | null>(null);

export function usePlatform() {
  const s = useContext(Ctx);
  if (!s) throw new Error('usePlatform must be used inside <PlatformProvider>');
  return s;
}

const stored = (key: string, otherwise: string) => (typeof window === 'undefined' ? otherwise : (localStorage.getItem(key) ?? otherwise));

export function PlatformProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<PlatformSession['admin']>();
  const [error, setError] = useState('');
  const [mode, setModeState] = useState(() => stored('atlas.mode', 'system') as Mode);
  const [theme, setThemeState] = useState(() => stored('atlas.platform.theme', 'glass') as Theme);

  useEffect(() => {
    api('/platform/me').then(setAdmin, (e) => setError(e.message));
  }, []);
  useEffect(() => {
    applyBusiness({ theme, brandColor: null, animations: true });
  }, [theme]);
  useEffect(() => {
    applyMode(mode);
    if (mode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyMode('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [mode]);

  if (error) return <div className="p-8 text-sm text-bad">Could not load your account: {error}</div>;
  if (!admin) return <div className="p-8 text-sm text-muted">Loading…</div>;
  return (
    <Ctx.Provider
      value={{
        admin,
        can: (k) => admin.can.includes(k),
        mode,
        setMode: setModeState,
        theme,
        setTheme: (t) => {
          localStorage.setItem('atlas.platform.theme', t);
          setThemeState(t);
        },
        motion: motionAllowed(true),
        signOut: async () => {
          await api('/platform-session', { method: 'DELETE' }).catch(() => null);
          window.location.href = '/platform/login';
        },
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
