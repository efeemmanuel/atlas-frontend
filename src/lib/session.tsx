/**
 * SessionContext (React's built-in context): who is signed in, their business, permissions,
 * modules that are on, branding and the branch picked in the top bar. Loaded once per page load.
 */
'use client';
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api';
import { applyBusiness, applyMode, Mode, motionAllowed, Theme } from './appearance';

export interface Branding {
  name: string;
  brandColor: string | null;
  logoUrl: string | null;
  currency: string;
  timezone: string;
  modules: string[];
  theme: Theme;
  show3d: boolean;
  animations: boolean;
}
interface Branch {
  id: string;
  code: string;
  name: string;
  status: 'active' | 'inactive';
}
interface Session {
  user: { id: string; fullName: string; email: string; isOwner: boolean };
  tenant: { id: string; name: string };
  branding: Branding;
  branches: Branch[];
  /** '' = all my branches */
  branchId: string;
  setBranchId: (id: string) => void;
  can: (permission?: string | string[]) => boolean;
  /** Holds the permission for every branch, not just some (a few actions need that, e.g. recalling a batch). */
  canEverywhere: (permission: string) => boolean;
  moduleOn: (key?: string) => boolean;
  signOut: () => Promise<void>;
  /** This user's light / dark choice. */
  mode: Mode;
  setMode: (m: Mode) => void;
  /** Animations allowed: business switch on and the device doesn't ask for reduced motion. */
  motion: boolean;
  /** Re-read branding after an admin changes the appearance, business details or modules. */
  reloadBranding: () => Promise<void>;
  /** Re-read the branches after one is added or changed. */
  reloadBranches: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function useSession() {
  const s = useContext(SessionContext);
  if (!s) throw new Error('useSession must be used inside <SessionProvider>');
  return s;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<{ user: Session['user']; tenant: Session['tenant']; branding: Branding; branches: Branch[]; perms: Set<string>; everywhere: Set<string>; modules: Set<string> }>();
  const [error, setError] = useState('');
  const [branchId, setBranchIdState] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [me, perms, branding] = await Promise.all([api('/auth/me'), api<{ key: string; branches: 'all' | string[] }[]>('/auth/me/permissions'), api<Branding>('/settings/branding')]);
        const permSet = new Set(perms.map((p) => p.key));
        const branches = permSet.has('branches.view') ? (await api('/branches?limit=100')).data : [];
        setData({ user: me.user, tenant: me.tenant, branding, branches, perms: permSet, everywhere: new Set(perms.filter((p) => p.branches === 'all').map((p) => p.key)), modules: new Set(branding.modules) });
        setBranchIdState(localStorage.getItem('atlas.branch') ?? '');
      } catch (e) {
        setError((e as Error).message);
      }
    })();
  }, []);

  const [mode, setModeState] = useState<Mode>(() => (typeof window === 'undefined' ? 'system' : ((localStorage.getItem('atlas.mode') as Mode) ?? 'system')));
  const setMode = useCallback((m: Mode) => {
    applyMode(m);
    setModeState(m);
  }, []);
  // Follow the device when the user chose "system".
  useEffect(() => {
    if (mode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyMode('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [mode]);

  // The business's theme, colour and animation switch apply to every screen.
  useEffect(() => {
    if (data) applyBusiness(data.branding);
  }, [data]);

  const reloadBranding = useCallback(async () => {
    const branding = await api<Branding>('/settings/branding');
    setData((d) => (d ? { ...d, branding, modules: new Set(branding.modules) } : d));
  }, []);

  const reloadBranches = useCallback(async () => {
    const branches = (await api('/branches?limit=100')).data;
    setData((d) => (d ? { ...d, branches } : d));
  }, []);

  const setBranchId = useCallback((id: string) => {
    localStorage.setItem('atlas.branch', id);
    setBranchIdState(id);
  }, []);

  const signOut = useCallback(async () => {
    await api('/session', { method: 'DELETE' }).catch(() => null);
    localStorage.removeItem('atlas.branch');
    window.location.href = '/login';
  }, []);

  if (error) return <div className="p-8 text-sm text-bad">Could not load your account: {error}</div>;
  if (!data) return <BootScreen />;

  const can = (p?: string | string[]) => !p || (Array.isArray(p) ? p.some((k) => data.perms.has(k)) : data.perms.has(p));
  const canEverywhere = (p: string) => data.everywhere.has(p);
  const moduleOn = (k?: string) => !k || data.modules.has(k);
  return <SessionContext.Provider value={{ ...data, branchId, setBranchId, can, canEverywhere, moduleOn, signOut, mode, setMode, motion: motionAllowed(data.branding.animations), reloadBranding, reloadBranches }}>{children}</SessionContext.Provider>;
}

/** Shown for the moment the account loads. */
function BootScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="flex items-center gap-3 text-sm text-muted">
        <span className="h-2.5 w-2.5 animate-ping rounded-full bg-brand" />
        Loading your workspace…
      </div>
    </div>
  );
}
