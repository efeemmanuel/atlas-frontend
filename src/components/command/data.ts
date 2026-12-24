/** What the command center reads, and how often. */
'use client';
import { useEffect, useState } from 'react';
import { MapState, STATES, TROUBLE } from '@/components/map/icons';
import { api } from '@/lib/api';

export interface FleetItem {
  id: string;
  branchId: string;
  state: MapState;
  /** Null when a transport company carries the goods. */
  vehicle: { id: string; registrationNumber: string; type: string } | null;
  position: { latitude: number; longitude: number; accuracyM: number | null; seenAt: string } | null;
  stoppedSince: string | null;
  driver: { id: string; fullName: string; phone: string } | null;
  shipment: {
    id: string;
    number: string;
    status: string;
    provider: string | null;
    receiver: string | null;
    dueBy: string | null;
    late: boolean;
    destination: { name: string | null; latitude: number | null; longitude: number | null };
    kmLeft: number | null;
    minutesLeft: number | null;
  } | null;
}
export interface MapPlace { id: string; name: string; type: 'warehouse' | 'store' | 'factory_floor' | 'third_party_warehouse'; status: string; latitude: number; longitude: number }

export const nameOf = (i: FleetItem) => i.vehicle?.registrationNumber ?? i.shipment?.provider ?? 'Transport company';
export const inTrouble = (i: FleetItem) => TROUBLE.includes(i.state);
const order = Object.keys(STATES);
/** Trouble first, then by name. */
export const troubleFirst = (items: FleetItem[]) => [...items].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || nameOf(a).localeCompare(nameOf(b)));

/** "3 h 5 min" */
export function span(minutes: number) {
  const m = Math.max(0, Math.round(minutes));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

/** Reads an address now, then every so often while the page is in view. null = don't. A new `version` reads at once. */
export function useLive<T>(path: string | null, seconds: number, version = 0) {
  const [got, setGot] = useState<{ path: string; data?: T; error: string; at: number }>();
  useEffect(() => {
    if (!path) return;
    let current = true;
    const load = () => {
      if (document.hidden) return;
      api<T>(path).then(
        (data) => current && setGot({ path, data, error: '', at: Date.now() }),
        (e) => current && setGot((g) => ({ path, data: g?.path === path ? g.data : undefined, error: e.message, at: Date.now() })),
      );
    };
    load();
    const t = setInterval(load, seconds * 1000);
    document.addEventListener('visibilitychange', load);
    return () => {
      current = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', load);
    };
  }, [path, seconds, version]);
  const mine = got?.path === path ? got : undefined;
  return { data: mine?.data, error: mine?.error ?? '', at: mine?.at, loading: !!path && !mine };
}

export const withQuery = (path: string, params: Record<string, string>) => `${path}?${new URLSearchParams(Object.entries(params).filter(([, v]) => v))}`;
