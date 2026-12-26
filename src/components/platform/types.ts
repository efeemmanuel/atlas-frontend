/** What the platform API sends, and small helpers the platform screens share. */
'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { exactMoney } from '@/lib/format';

export interface Feature { key: string; name: string; requires: string[] }
/** A kind of business inside a pack: what it can't do without, and what can be ticked. */
export interface Model { key: string; /** What Atlas ticks to begin with, to go back to. */ usual: string[]; tenants: number; pack: NonNullable<Pack['key']>; name: string; description: string; /** How its work goes, step by step. */ flow: string[]; always: string[]; features: { key: string; on: boolean; about: string; without?: string; /** Every kind in the pack can tick it. */ shared?: boolean }[] }
export type Art = 'truck' | 'van' | 'warehouse' | 'store' | 'parcel';
export interface Pack { id: string; /** Businesses with it that are none of its kinds. */ withoutKind: number; key?: 'logistics' | 'supply_chain' | 'analytics' | null; name: string; description: string; art: Art; color: string; features: string[]; status: 'active' | 'retired'; tenants: number; /** What Atlas starts this pack with. */ standard: string[]; /** All it may ever hold: another pack's features are refused. */ allowed: string[] }
export interface Plan {
  id: string; name: string; description: string; price: number; currency: string; period: 'monthly' | 'yearly';
  /** null = every feature */
  features: string[] | null;
  /** null = every theme */
  themes: string[] | null;
  /** null = every 3D pack */
  scenePacks: string[] | null;
  /** What it asks for things it doesn't include: 'theme:tower', 'scene:night', 'feature:costs'. */
  addOns: Record<string, number>;
  /** null = no limit */
  maxUsers: number | null; maxBranches: number | null;
  status: 'active' | 'retired'; tenants: number;
}
export type State = 'active' | 'quiet' | 'waiting' | 'suspended';
export interface Tenant {
  id: string; name: string; country: string; state: State; createdAt: string; suspendedReason: string | null; suspendedAt: string | null;
  brandColor: string | null; logoUrl: string | null; packs: { id: string; name: string; color: string }[]; /** Its kinds of business, by key. A pack can have several. */ models: string[]; modelNames: string[]; plan: string | null; planId: string | null;
  price: number | null; currency: string | null; period: string | null; people: number; lastActive: string | null;
}
export interface Setup {
  packIds: string[];
  /** Its kinds of business; a pack can have several. A pack without one gives everything it holds. */
  models: string[];
  planId: string | null;
  /** With a model: what was ticked or unticked. Without one: left over from when a pack changed for new businesses only, not set by hand. */
  features: Record<string, boolean>;
  /** What is here wins over the plan; null = no limit. */
  limits: { maxUsers?: number | null; maxBranches?: number | null; price?: number; themes?: string[] | null; scenePacks?: string[] | null; /** On top of the plan, at its price. */ extras?: string[] };
}
export interface Resolved { key: string; name: string; on: boolean; why: 'pack' | 'added' | 'needed' | 'removed' | 'plan' | 'needs' | 'none' }
export interface TenantDetail extends Tenant {
  owner: { fullName: string; email: string; phone: string | null } | null;
  setup: Setup;
  /** Extras whose price here is not the plan's any more. */
  extraPrices: Record<string, number>;
  features: Resolved[];
  use: { maxUsers: number | null; maxBranches: number | null; users: number; branches: number };
}

/** A business asks for another sector pack. */
export interface PackRequest {
  id: string; tenantId: string; tenant: string; pack: NonNullable<Pack['key']>; packName: string; model: string | null; modelName: string | null; note: string | null;
  status: 'waiting' | 'approved' | 'refused' | 'cancelled'; answer: string | null; price: number | null; /** What its plan asks for the pack. */ listed: number | null;
  currency: string | null; period: string | null; askedByName: string | null; createdAt: string; decidedAt: string | null;
}
export const wanted = (r: Pick<PackRequest, 'packName' | 'modelName'>) => [r.packName, r.modelName].filter(Boolean).join(', ');

/** How one business is doing in a period, against the same length of time before it. */
export interface Insights {
  period: { from: string; to: string }; interval: 'day' | 'week'; currency: string;
  now: Figures; before: Figures;
  trend: (Figures & { date: string })[];
  people: { joined: number; invited: number; activeWeek: number; active: number; activeBefore: number };
  busiest: { id: string; fullName: string; actions: number; last: string }[];
  branches: { id: string; name: string; orders: number; value: number; delivered: number; onTime: number; late: number }[];
  orderStatus: { status: string; count: number }[];
  shipmentStatus: { status: string; count: number }[];
  fleet: { vehicles: number; drivers: number; onTheRoad: number };
  /** total null = it only shows things, so its use can't be counted. */
  features: { key: string; name: string; total: number | null; added: number | null; last: string | null }[];
  health: { score: number | null; checks: { key: string; name: string; mark: 'good' | 'watch' | 'bad'; text: string }[] };
}
export interface Figures { orders: number; orderValue: number; delivered: number; onTime: number; late: number; costs: number }

export const priceOf = (p: { price: number | null; currency: string | null; period: string | null }) =>
  p.price === null || !p.currency ? '' : p.price === 0 ? 'Free' : `${exactMoney(p.price, p.currency)} a ${p.period === 'yearly' ? 'year' : 'month'}`;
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

/** Packs, plans and features together, for the forms that choose between them. */
export function useCatalog() {
  const packs = useGet<Pack[]>('/platform/packs');
  const plans = useGet<Plan[]>('/platform/plans');
  const features = useGet<Feature[]>('/platform/features');
  const models = useGet<Model[]>('/platform/models');
  const ready = packs.data && plans.data && features.data && models.data;
  return { catalog: ready ? { packs: packs.data!, plans: plans.data!, features: features.data!, models: models.data! } : undefined, error: packs.error || plans.error || features.error || models.error };
}
export type Catalog = NonNullable<ReturnType<typeof useCatalog>['catalog']>;
