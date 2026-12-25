/**
 * SessionContext (React's built-in context): who is signed in, their business, permissions,
 * modules that are on, branding and the branch picked in the top bar. Loaded once per page load.
 */
'use client';
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api, setOpenedIn } from './api';
import { applyBusiness, applyMode, Mode, motionAllowed, ScenePack, Theme } from './appearance';

/** Steps that need two people's counts, all off until the API says otherwise. */
const NO_CHECKS = { production: false, transferDispatch: false, transferReceive: false, shipmentLoading: false };
/** Theft protection, all off until the API says otherwise. */
const NO_PROTECTION = { losses: false, photo: false, witness: false, outside: false, prices: false, code: false };
const loadBranding = async () => {
  const b = await api<Branding>('/settings/branding');
  return { ...b, checks: b.checks ?? NO_CHECKS, protection: b.protection ?? NO_PROTECTION };
};

export interface Branding {
  name: string;
  brandColor: string | null;
  logoUrl: string | null;
  country: string;
  currency: string;
  timezone: string;
  modules: string[];
  /** Steps that need two people's counts (a handover) instead of one click. */
  checks: { production: boolean; transferDispatch: boolean; transferReceive: boolean; shipmentLoading: boolean };
  /** How those counts are done: nobody at two stages, a checker picked by Atlas, a supervisor for differences. */
  counting: { apart: boolean; pick: boolean; supervisor: boolean };
  /** Theft protection: damage reported first (photo, second person, decided outside the branch), fixed prices, codes only to the customer's own number. */
  protection: { losses: boolean; photo: boolean; witness: boolean; outside: boolean; prices: boolean; code: boolean };
  /** Who usually pays for a delivery, as the business set it. */
  feeFrom?: 'receiver' | 'goods' | 'client' | 'paid';
  theme: Theme;
  /** Themes its plan allows. */
  themes: string[];
  scenePack: ScenePack;
  /** 3D packs its plan allows. */
  scenePacks: string[];
  show3d: boolean;
  animations: boolean;
  /** Sign-in, password and invitation pages show this look too. */
  themedSignIn: boolean;
  /** For the business's own sign-in link: /login?b=<slug>. */
  slug: string | null;
}
interface Branch {
  id: string;
  code: string;
  name: string;
  status: 'active' | 'inactive';
  isDefault: boolean;
}
interface Session {
  user: { id: string; fullName: string; email: string; isOwner: boolean };
  tenant: { id: string; name: string };
  /** A platform admin working inside this business. They may do everything. */
  platform: boolean;
  branding: Branding;
  branches: Branch[];
  /** '' = all my branches */
  branchId: string;
  setBranchId: (id: string) => void;
  can: (permission?: string | string[]) => boolean;
  /** Holds the permission for every branch, not just some (a few actions need that, e.g. recalling a batch). */
  canEverywhere: (permission: string) => boolean;
  /** Holds the permission for this branch. */
  canAt: (permission: string, branchId: string) => boolean;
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

/** Who is signed in, for shared parts that also work outside a business (the platform admin's screens). */
export const useUserId = () => useContext(SessionContext)?.user.id ?? 'platform';

export function useSession() {
  const s = useContext(SessionContext);
  if (!s) throw new Error('useSession must be used inside <SessionProvider>');
  return s;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<{ user: Session['user']; tenant: Session['tenant']; platform: boolean; branding: Branding; branches: Branch[]; perms: Map<string, 'all' | string[]>; modules: Set<string> }>();
  const [error, setError] = useState('');
  const [branchId, setBranchIdState] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [me, perms, branding, branches] = await Promise.all([api('/auth/me'), api<{ key: string; branches: 'all' | string[] }[]>('/auth/me/permissions'), loadBranding(), api<Branch[]>('/auth/me/branches')]);
        setOpenedIn(me.platform ? me.tenant.id : 'own');
        const permMap = new Map(perms.map((p) => [p.key, p.branches]));
        setData({ user: me.user, tenant: me.tenant, platform: !!me.platform, branding, branches, perms: permMap, modules: new Set(branding.modules) });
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
    const branding = await loadBranding();
    setData((d) => (d ? { ...d, branding, modules: new Set(branding.modules) } : d));
  }, []);

  const reloadBranches = useCallback(async () => {
    const branches = await api<Branch[]>('/auth/me/branches');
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

  if (error)
    return (
      <div className="page-bg flex min-h-screen items-center justify-center p-6">
        <div role="alert" className="panel solid max-w-sm p-6 text-center">
          <p className="font-semibold text-fg">We couldn’t open your workspace</p>
          <p className="mt-1 text-sm text-muted">{error}</p>
          <div className="mt-5 flex justify-center gap-2">
            <button type="button" onClick={() => window.location.reload()} className="rounded-ctl bg-brand px-4 py-2 text-sm font-medium text-brand-fg hover:opacity-90">Try again</button>
            <button type="button" onClick={() => (window.location.href = "/login")} className="rounded-ctl border border-line px-4 py-2 text-sm text-fg hover:bg-surface-2">Sign in again</button>
          </div>
        </div>
      </div>
    );
  if (!data) return <BootScreen />;

  const can = (p?: string | string[]) => !p || (Array.isArray(p) ? p.some((k) => data.perms.has(k)) : data.perms.has(p));
  const canEverywhere = (p: string) => data.perms.get(p) === 'all';
  const canAt = (p: string, branchId: string) => canEverywhere(p) || !!data.perms.get(p)?.includes(branchId);
  const moduleOn = (k?: string) => !k || data.modules.has(k);
  // Without Branch management the business works as one place: its main branch, and no choosing anywhere.
  const oneBranch = !moduleOn('branches');
  const branches = oneBranch ? [data.branches.find((b) => b.isDefault) ?? data.branches[0]].filter(Boolean) : data.branches;
  return <SessionContext.Provider value={{ ...data, branches, branchId: oneBranch ? '' : branchId, setBranchId, can, canEverywhere, canAt, moduleOn, signOut, mode, setMode, motion: motionAllowed(data.branding.animations), reloadBranding, reloadBranches }}>{children}</SessionContext.Provider>;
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
