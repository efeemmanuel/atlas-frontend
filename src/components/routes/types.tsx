/** Routes: one vehicle, one day, many stops. The API works out the order, the times and the load. */
'use client';
import { span } from '@/components/command/data';
import type { Pin } from '@/components/map/map-view';
import { Badge } from '@/components/ui';
import { num } from '@/lib/format';
import { useWorkedOut } from '@/lib/records';

export type RouteStatus = 'planned' | 'on_road' | 'done' | 'cancelled';
export interface Load { unit: string; load: number; capacity: number | null; over: boolean; unknown: number }
export interface Stop {
  shipmentId: string; kind: 'pickup' | 'drop'; lat: number | null; lng: number | null; km: number | null; minutes: number | null; arrivesAt: string | null;
  number: string; status: string; receiver: string; address: string | null; dueBy: string | null; expectedAt: string | null; deliveredAt: string | null; kg: number; items: { name: string; quantity: number; unit: string | null }[];
}
interface Way { km: number; minutes: number; trafficMinutes: number; backAt: string | null; leavesAt: string; source: 'traffic' | 'learned' | 'guess' }
export interface RouteCosts { trips: number; perKm: number | null; expected: number | null; spent: number }
export interface RouteRow extends Way {
  id: string; number: string; day: string; branchId: string; driverId: string | null; driver: string | null; vehicleId: string | null; vehicle: string | null; vehicleType: string | null; start: string | null;
  shipments: number; delivered: number; failed: number; finished: number; leftAt: string | null; status: RouteStatus;
}
export interface FullRoute extends RouteRow {
  startLocationId: string; startLat: number | null; startLng: number | null; comesBack: boolean; stopMinutes: number; ownOrder: boolean; suggested: boolean; stops: Stop[]; path: [number, number][] | null; note: string | null; plannedBy: string | null; createdAt: string; lastAt: string | null;
  load: Load; actual: { km: number | null; minutes: number | null }; costs: RouteCosts | null; position: { lat: number; lng: number; heading: number | null; seenAt: string } | null;
}
export interface Preview extends Way {
  stops: Stop[]; ownOrder: boolean; path: [number, number][] | null; difference: { km: number; minutes: number }; start: { name: string; lat: number; lng: number }; load: Load; otherRoutes: string[]; late: { number: string; dueBy: string }[]; costs: RouteCosts | null;
}

/** One route Atlas suggests. Nothing is saved until somebody accepts it. */
export interface Suggested {
  shipmentIds: string[]; driverId: string | null; driver: string | null; vehicleId: string | null; vehicle: string | null; vehicleType: string | null; stops: Stop[]; leavesAt: string; backAt: string | null; km: number; minutes: number; source: Way['source'];
  load: Load; why: string[]; saves: { km: number; minutes: number; money: number | null };
}
export interface Suggestions {
  start: { name: string; lat: number; lng: number }; routes: Suggested[]; left: { id: string; number: string; receiver: string; dueBy: string | null; why: string }[]; free: { vehicles: number; drivers: number }; saves: Suggested['saves'];
}

export const ROUTE_STATUS: Record<RouteStatus, { label: string; tone: 'neutral' | 'info' | 'ok' }> = {
  planned: { label: 'Planned', tone: 'neutral' }, on_road: { label: 'On the road', tone: 'info' }, done: { label: 'Done', tone: 'ok' }, cancelled: { label: 'Cancelled', tone: 'neutral' },
};
export const RouteBadge = ({ status }: { status: RouteStatus }) => <Badge tone={ROUTE_STATUS[status].tone}>{ROUTE_STATUS[status].label}</Badge>;

/** Where the times come from, said on every screen that shows them. */
export const SOURCE: Record<Way['source'], string> = {
  traffic: 'Real roads, with the traffic expected at that time.',
  learned: 'From how fast your own vehicles drove here before.',
  guess: 'A rough guess from the distance. It gets better as your vehicles share their position.',
};
export const distance = (km: number) => `${num(Math.round(km * 10) / 10)} km`;
export const stopKey = (s: { shipmentId: string; kind: string }) => s.kind + s.shipmentId;
/** Two shipments for the same door share a number. */
export function numbered(stops: Stop[]) {
  let n = 0;
  return stops.map((s, i) => {
    const before = stops[i - 1];
    if (!(before && s.lat !== null && s.km !== null && s.km < 0.05 && before.lat !== null)) n++;
    return { ...s, n };
  });
}
export const loadText = (l: Load) => `${num(Math.round(l.load))} ${l.unit}`;

const DOT = { todo: 'bg-brand text-brand-fg', done: 'bg-ok text-white', failed: 'bg-bad text-white', pickup: 'bg-fg text-bg' };
export const lookOf = (s: Stop): keyof typeof DOT => (['delivered', 'returned'].includes(s.status) ? 'done' : s.status === 'delivery_failed' ? 'failed' : s.kind === 'pickup' ? 'pickup' : 'todo');
export function StopDot({ n, look, big }: { n: number; look: keyof typeof DOT; big?: boolean }) {
  return <span className={`flex shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${DOT[look]} ${big ? 'h-8 w-8 border-2 border-bg shadow-lg' : 'h-7 w-7'}`}>{n}</span>;
}
/** The stops as numbered pins; stops at one door share a pin. */
export function stopPins(stops: Stop[]): Pin[] {
  const seen = new Set<number>();
  return numbered(stops).filter((s) => s.lat !== null && s.lng !== null && !seen.has(s.n) && seen.add(s.n))
    .map((s) => ({ id: stopKey(s), lat: s.lat!, lng: s.lng!, z: 100 - s.n, label: `Stop ${s.n}: ${s.receiver}`, node: <StopDot n={s.n} look={lookOf(s)} big /> }));
}

/** The figures under a plan: what to expect, in words. */
export const totalTime = (w: { leavesAt: string; backAt: string | null; stops: Stop[] }) => {
  const end = w.backAt ?? w.stops.findLast((s) => s.arrivesAt)?.arrivesAt;
  return end ? span((Date.parse(end) - Date.parse(w.leavesAt)) / 60_000) : '—';
};

export const usePreview = (body: object | null) => useWorkedOut<Preview>('/routes/preview', body);
