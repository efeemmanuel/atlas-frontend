/** What the platform API sends, and small helpers the platform screens share. */
'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { exactMoney } from '@/lib/format';

export interface Plan {
  id: string; name: string; description: string; price: number; currency: string; period: 'monthly' | 'yearly';
  /** null = no limit */
  maxUsers: number | null; maxBranches: number | null;
  /** To Ask Atlas, a month, with the AI. */
  maxQuestions: number | null;
  status: 'active' | 'retired'; tenants: number;
}
export type State = 'active' | 'quiet' | 'waiting' | 'suspended';
export interface Tenant {
  id: string; name: string; country: string; state: State; createdAt: string; suspendedReason: string | null; suspendedAt: string | null;
  brandColor: string | null; logoUrl: string | null; plan: string | null; planId: string | null;
  price: number | null; currency: string | null; period: string | null; people: number; lastActive: string | null;
  /** The last day of the free trial of a company that signed up by itself. */
  trialEndsOn: string | null; billed: boolean;
}

export interface Setup {
  planId: string | null;
  /** What is here wins over the plan; null = no limit. */
  limits: { maxUsers?: number | null; maxBranches?: number | null; maxQuestions?: number | null; price?: number; };
}
export interface TenantDetail extends Tenant {
  owner: { fullName: string; email: string; phone: string | null } | null;
  setup: Setup;
  use: { maxUsers: number | null; maxBranches: number | null; users: number; branches: number };
}

/** How one business is doing in a period, against the same length of time before it. */
export interface Insights {
  period: { from: string; to: string }; interval: 'day' | 'week';
  now: Figures; before: Figures;
  trend: (Figures & { date: string })[];
  people: { joined: number; invited: number; activeWeek: number; active: number; activeBefore: number };
  busiest: { id: string; fullName: string; actions: number; last: string }[];
  branches: { id: string; name: string; delivered: number; onTime: number; late: number }[];
  shipmentStatus: { status: string; count: number }[];
  fleet: { vehicles: number; drivers: number; onTheRoad: number };
  health: { score: number | null; checks: { key: string; name: string; mark: 'good' | 'watch' | 'bad'; text: string }[] };
}
export interface Figures { delivered: number; onTime: number; late: number }

export const priceOf = (p: { price: number | null; currency: string | null; period: string | null }) =>
  p.price === null || !p.currency ? '' : p.price === 0 ? 'Free' : `${exactMoney(p.price, p.currency)} a ${p.period === 'yearly' ? 'year' : 'month'}`;
/** Its free trial, until it is billed. */
export function trialOf(t: Pick<Tenant, 'trialEndsOn' | 'billed'>) {
  if (!t.trialEndsOn || t.billed) return null;
  const left = Math.ceil((Date.parse(`${t.trialEndsOn}T23:59:59`) - Date.now()) / 86_400_000) - 1;
  return { over: left < 0, text: left < 0 ? 'Trial over' : left === 0 ? 'Trial ends today' : `Trial: ${left} ${left === 1 ? 'day' : 'days'} left` };
}
export const businesses = (n: number) => `${n} ${n === 1 ? 'business' : 'businesses'}`;

/** Loads one address, and again on reload(). null: nothing to load. */
export function useGet<T>(path: string | null) {
  const [got, setGot] = useState<{ path: string; data?: T; error: string }>();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (path === null) return;
    let current = true;
    api<T>(path).then((data) => current && setGot({ path, data, error: '' }), (e) => current && setGot({ path, error: e.message }));
    return () => {
      current = false;
    };
  }, [path, n]);
  const mine = got?.path === path ? got : undefined;
  return { data: mine?.data, error: mine?.error ?? '', loading: !mine, reload: useCallback(() => setN((x) => x + 1), []), set: (data: T) => path !== null && setGot({ path, data, error: '' }) };
}
