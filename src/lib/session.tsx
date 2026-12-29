/**
 * SessionContext (React's built-in context): who is signed in, their business, permissions,
 * branding and the branch picked in the top bar. Loaded once per page load.
 */
'use client';
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api, setOpenedIn } from './api';
import { applyMode, keepBrand, Mode, motionAllowed } from './appearance';

/** Parts of Atlas a business can do without (Settings). What is off stays out of the screens. */
/** `clients`: the business delivers for others. Off for one that delivers its own goods: no clients, no bills to them, and the money at the door is its own. */
export type Switches = Record<'clients' | 'clientPages' | 'clientRequests' | 'customerLinks' | 'cashAtDoor' | 'closeDay' | 'askAtlas' | 'suggestRiders', boolean>;

export type FieldState = 'off' | 'optional' | 'required';
export interface Branding {
  switches: Switches;
  name: string;
  brandColor: string | null;
  logoUrl: string | null;
  /** The end of its own sign-in address: /login?b=<slug>. */
  slug: string | null;
  country: string;
  currency: string;
  timezone: string;
  /** A delivery is only closed with the receiver's code. */
  deliveryCode: boolean;
  /** Messages about deliveries go to the receiver. Otherwise to the client, who tells their own customer. */
  tellReceivers: boolean;
  /** When a second person has to agree. `all`: everything; `important`: only where money can go missing. */
  approvals: 'none' | 'important' | 'all';
  /** Who usually pays for a delivery, as the business set it. */
  feeFrom: 'receiver' | 'goods' | 'client' | 'paid';
  /** What the forms ask for besides what they always need, as the Atlas team decided for this kind of business. Read it with `useFields`. */
  fields: Record<string, FieldState>;
  /** Sign-in, password and invitation pages show this look too. */
}
interface Branch {
  id: string;
  code: string;
  name: string;
  status: 'active' | 'inactive';
  isDefault: boolean;
  /** Where it is on the map, when somebody said so. */
  latitude: number | null;
  longitude: number | null;
  line1: string | null;
  city: string | null;
  state: string | null;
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
  signOut: () => Promise<void>;
  /** This user's light / dark choice. */
  mode: Mode;
  setMode: (m: Mode) => void;
  /** Animations allowed: the device doesn't ask for reduced motion. */
  motion: boolean;
  /** Re-read branding after an admin changes the appearance or business details. */
  reloadBranding: () => Promise<void>;
  /** Re-read the branches after one is added or changed. */
  reloadBranches: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

/** Who is signed in, for shared parts that also work outside a business (the platform admin's screens). */
export const useUserId = () => useContext(SessionContext)?.user.id ?? 'platform';

/** For parts the Atlas team's screens share: null there. */
export const useMaybeSession = () => useContext(SessionContext);

export function useSession() {
  const s = useContext(SessionContext);
  if (!s) throw new Error('useSession must be used inside <SessionProvider>');
  return s;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<{ user: Session['user']; tenant: Session['tenant']; platform: boolean; branding: Branding; branches: Branch[]; perms: Map<string, 'all' | string[]> }>();
  const [error, setError] = useState('');
  const [branchId, setBranchIdState] = useState('');

  useEffect(() => {
    (async () => {
      try {
        // One answer instead of four: who, what they may do, the business's look, their branches.
        const { permissions: perms, branding, branches, ...me } = await api<any>('/auth/session') as { permissions: { key: string; branches: 'all' | string[] }[]; branding: Branding; branches: Branch[]; user: Session['user']; tenant: Session['tenant']; platform?: boolean };
        setOpenedIn(me.platform ? me.tenant.id : 'own');
        const permMap = new Map(perms.map((p) => [p.key, p.branches]));
        setData({ user: me.user, tenant: me.tenant, platform: !!me.platform, branding, branches, perms: permMap });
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

  // The business's colour applies to every screen.
  useEffect(() => {
    if (!data) return;
    keepBrand(data.branding.brandColor);
  }, [data]);

  const reloadBranding = useCallback(async () => {
    const branding = await api<Branding>('/settings/branding');
    setData((d) => (d ? { ...d, branding } : d));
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
  return <SessionContext.Provider value={{ ...data, branchId, setBranchId, can, canEverywhere, canAt, signOut, mode, setMode, motion: motionAllowed(), reloadBranding, reloadBranches }}>{children}</SessionContext.Provider>;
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

/** Whether a field is asked for and needed. `has`: one that is filled in already always shows, or nobody could change it. */
export function useFields(form: 'rider' | 'vehicle' | 'delivery') {
  const { fields } = useSession().branding;
  return (name: string, has?: unknown) => {
    const state = fields[`${form}.${name}`] ?? 'optional';
    return { show: state !== 'off' || !!has, required: state === 'required' };
  };
}

/** In a shop that delivers its own goods the receiver is its customer: every word about receivers goes through this. */
export function useSay() {
  const { clients } = useSession().branding.switches;
  return (text: string) => (clients ? text : shopWords(text));
}
export const shopWords = (text: string) => text.replace(/\b([Rr])eceiver/g, (_, r) => (r === 'R' ? 'Customer' : 'customer'));
