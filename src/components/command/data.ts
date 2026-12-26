/** What the command center reads, and how often. */
'use client';
import { useEffect, useState } from 'react';
import { MapState, STATES, TROUBLE } from '@/components/map/icons';
import { api } from '@/lib/api';
import { num } from '@/lib/format';

export interface FleetItem {
  id: string;
  branchId: string;
  state: MapState;
  /** Null when a transport company carries the goods. */
  vehicle: { id: string; registrationNumber: string; type: string } | null;
  position: { latitude: number; longitude: number; accuracyM: number | null; heading: number | null; seenAt: string } | null;
  stoppedSince: string | null;
  driver: { id: string; fullName: string; phone: string } | null;
  shipment: {
    id: string;
    number: string;
    status: string;
    provider: string | null;
    /** A rented truck: its plate, and whom to call. */
    truck: { plate: string | null; type: string | null; driver: string | null; truckDriverPhone: string | null } | null;
    receiver: string | null;
    dueBy: string | null;
    late: boolean;
    destination: { name: string | null; latitude: number | null; longitude: number | null };
    kmLeft: number | null;
    minutesLeft: number | null;
    arrivesAt: string | null;
    /** The time counts the traffic right now; otherwise it is a rough guess from the distance. */
    traffic: boolean;
  } | null;
  /** A bus with passengers. */
  trip: {
    id: string; number: string; status: 'boarding' | 'departed'; passengers: number; dueAt: string; late: boolean; destination: { name: string | null; latitude: number | null; longitude: number | null };
    kmLeft: number | null; minutesLeft: number | null; arrivesAt: string | null; traffic: boolean;
  } | null;
}
/** What it is out with: a load, or passengers. Both know where they go and how far that is. */
export const outWith = (i: FleetItem) => i.shipment ?? i.trip;
export interface Trip { goods: { name: string; quantity: number; unit: string | null }[]; route: [number, number][] | null; trafficMinutes: number | null; driven?: [number, number][] | null }
/** The road already driven, joined to where the vehicle is now so the line reaches it. */
export function behind(driven: [number, number][] | null | undefined, at: { latitude: number; longitude: number } | null) {
  const points = (driven ?? []).map(([lat, lng]) => ({ lat, lng }));
  return at ? [...points, { lat: at.latitude, lng: at.longitude }] : points;
}

/** How fresh a position is: live under 2 minutes, late under 10, old after. */
export type Freshness = 'live' | 'late' | 'old';
export const freshness = (seenAt: string, now = Date.now()): Freshness => {
  const s = (now - Date.parse(seenAt)) / 1000;
  return s < 120 ? 'live' : s < 600 ? 'late' : 'old';
};
/** The time now, again every `every` ms: for "seen 20 s ago" that keeps counting between updates. */
export function useNow(every: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [every]);
  return now;
}

/** "20 s", "4 min", "2 h" */
export function age(seenAt: string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - Date.parse(seenAt)) / 1000));
  return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h`;
}
/** The rest of the road: the route is worked out every few minutes, so what is already behind the vehicle is left off. */
export function ahead(route: [number, number][], at: { latitude: number; longitude: number } | null) {
  const points = route.map(([lat, lng]) => ({ lat, lng }));
  if (!at) return points;
  const far = points.map((p) => (p.lat - at.latitude) ** 2 + ((p.lng - at.longitude) * Math.cos((at.latitude * Math.PI) / 180)) ** 2);
  return [{ lat: at.latitude, lng: at.longitude }, ...points.slice(far.indexOf(Math.min(...far)) + 1)];
}
export interface MapPlace { id: string; name: string; type: 'warehouse' | 'store' | 'factory_floor' | 'third_party_warehouse'; status: string; latitude: number; longitude: number }

export const nameOf = (i: FleetItem) => i.vehicle?.registrationNumber ?? i.shipment?.truck?.plate ?? i.shipment?.provider ?? 'Transport company';
/** Our driver, or whoever drives the rented truck. */
export const driverOf = (i: FleetItem) => (i.driver ? { name: i.driver.fullName, phone: i.driver.phone } : i.shipment?.truck?.driver ? { name: i.shipment.truck.driver, phone: i.shipment.truck.truckDriverPhone } : null);
export const typeOf = (i: FleetItem) => i.vehicle?.type ?? i.shipment?.truck?.type ?? 'truck';
export const inTrouble = (i: FleetItem) => TROUBLE.includes(i.state);
/** On its way and heard lately: drawn from above, turned the way it goes. */
export const moves = (i: FleetItem) => i.position?.heading != null && !!outWith(i) && ['on_road', 'late'].includes(i.state) && Date.now() - Date.parse(i.position.seenAt) < 15 * 60_000;
const order = Object.keys(STATES);
/** Trouble first, then by name. */
export const troubleFirst = (items: FleetItem[]) => [...items].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || nameOf(a).localeCompare(nameOf(b)));

/** "40 BAG Rice"; goods written in words have no unit. */
export const amount = (g: Trip['goods'][number]) => [num(g.quantity), g.unit, g.name].filter(Boolean).join(' ');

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
