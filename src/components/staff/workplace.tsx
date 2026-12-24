/** Where the staff screens are used: inside a business, or by the Atlas team for itself. The screens are the same; this says which API and addresses they use. */
'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Now } from './types';

export interface Workplace {
  /** '/staff' or '/platform/staff'. */
  api: string;
  /** What comes before the addresses of the screens: '' or '/platform'. */
  home: string;
  atlas: boolean;
  me: string;
  can: (permission: string) => boolean;
  timezone?: string;
  branches: { id: string; name: string }[];
  branchId: string;
  show3d: boolean;
  motion: boolean;
}
const Ctx = createContext<Workplace | null>(null);
export const WorkplaceProvider = Ctx.Provider;
export function useWorkplace() {
  const w = useContext(Ctx);
  if (!w) throw new Error('useWorkplace must be used inside <WorkplaceProvider>');
  return w;
}

const CHANGED = 'atlas:staff';
/** Tells the button in the top bar and My space that someone went out, came back or asked for leave. */
export const staffChanged = () => window.dispatchEvent(new Event(CHANGED));
/** Runs when that happens, here or by the clock. */
export function useStaffChanges(run: () => void) {
  useEffect(() => {
    window.addEventListener(CHANGED, run);
    return () => window.removeEventListener(CHANGED, run);
  }, [run]);
}

/** Am I out, and for whom do I cover. Looks again every minute. */
export function useNow() {
  const w = useWorkplace();
  const [now, setNow] = useState<Now>();
  useEffect(() => {
    let current = true;
    const look = () => api<Now>(`${w.api}/now`).then((n) => current && setNow(n), () => null);
    look();
    const t = setInterval(look, 60_000);
    window.addEventListener(CHANGED, look);
    return () => {
      current = false;
      clearInterval(t);
      window.removeEventListener(CHANGED, look);
    };
  }, [w.api]);
  return now;
}
