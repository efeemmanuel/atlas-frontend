/** How vehicles, branches and delivery points look on a map. */
'use client';
import type { ReactNode } from 'react';
import { Bike, Bus, Car, CircleX, Clock, CirclePause, Flag, Fuel, LucideIcon, Container, Motorbike, Siren, Store, TriangleAlert, Truck, UserRound, Van, WifiOff } from 'lucide-react';

export const VEHICLE_ICON: Record<string, LucideIcon> = { truck: Truck, van: Van, bus: Bus, tanker: Fuel, motorbike: Motorbike, tricycle: Motorbike, bicycle: Bike, pickup: Truck, trailer: Container, car: Car, other: Truck };

export type MapState = 'sos' | 'problem' | 'failed' | 'late' | 'stopped' | 'silent' | 'on_road' | 'loading' | 'free' | 'off';
type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'neutral' | 'brand';
/** In the order the list shows them: trouble first. */
export const STATES: Record<MapState, { label: string; tone: Tone; look: string; sign?: LucideIcon }> = {
  sos: { label: 'SOS', tone: 'bad', look: 'bg-bad text-white', sign: Siren },
  problem: { label: 'Broken down', tone: 'bad', look: 'bg-bad text-white', sign: TriangleAlert },
  failed: { label: 'Delivery failed', tone: 'bad', look: 'bg-bad text-white', sign: CircleX },
  late: { label: 'Late', tone: 'warn', look: 'bg-warn text-white', sign: Clock },
  stopped: { label: 'Standing still', tone: 'warn', look: 'bg-warn text-white', sign: CirclePause },
  silent: { label: 'No signal', tone: 'neutral', look: 'bg-fg text-bg', sign: WifiOff },
  on_road: { label: 'On the road', tone: 'ok', look: 'bg-ok text-white' },
  loading: { label: 'Waiting to leave', tone: 'info', look: 'bg-info text-white' },
  free: { label: 'Free', tone: 'neutral', look: 'bg-bg text-fg' },
  off: { label: 'Not in use', tone: 'neutral', look: 'bg-bg text-muted' },
};

/** Someone should look at these. */
export const TROUBLE: MapState[] = ['sos', 'problem', 'failed', 'late', 'stopped', 'silent'];

export function VehiclePin({ type, state, selected, pulse }: { type: string; state: MapState; selected?: boolean; pulse?: boolean }) {
  const I = VEHICLE_ICON[type] ?? Truck;
  const { look, sign: Sign } = STATES[state];
  return (
    <span className={`relative isolate flex items-center justify-center rounded-full border-2 border-bg shadow-lg transition-[width,height] ${look} ${selected ? 'h-12 w-12 ring-4 ring-brand' : 'h-9 w-9'}`}>
      {pulse && <span aria-hidden className={`absolute inset-0 -z-10 animate-ping rounded-full opacity-60 ${look}`} />}
      <I className={selected ? 'h-6 w-6' : 'h-[18px] w-[18px]'} />
      {Sign && <span className="absolute -right-1.5 -top-1.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-bg text-fg shadow"><Sign className="h-3 w-3" /></span>}
    </span>
  );
}

const BODY: Record<Tone, string> = { ok: 'text-ok', warn: 'text-warn', bad: 'text-bad', info: 'text-info', neutral: 'text-muted', brand: 'text-brand' };
const Glass = (p: { x: number; y: number; width: number; height: number }) => <rect {...p} rx={1.5} fill="var(--fg)" opacity={0.55} />;
/** Vehicles from above, nose up, in a 24 x 48 box. The body takes the colour of the state. */
const FROM_ABOVE: Record<string, ReactNode> = {
  motorbike: <><rect x={10} y={1} width={4} height={13} rx={2} fill="var(--fg)" /><path d="M4.5 15.5 12 12l7.5 3.5" fill="none" stroke="var(--fg)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /><rect x={8} y={12} width={8} height={18} rx={4} fill="currentColor" stroke="var(--bg)" /><path d="M6 24c0-5 2.5-7 6-7s6 2 6 7z" fill="currentColor" stroke="var(--bg)" /><circle cx={12} cy={20} r={4} fill="var(--fg)" stroke="var(--bg)" /><rect x={4.5} y={28} width={15} height={16} rx={2.5} fill="currentColor" stroke="var(--bg)" /><path d="M4.5 35h15" stroke="var(--bg)" opacity={0.6} /></>,
  car: <><rect x={4} y={7} width={16} height={34} rx={6} fill="currentColor" /><Glass x={6.5} y={15} width={11} height={5} /><Glass x={6.5} y={32} width={11} height={3.5} /></>,
  van: <><rect x={3.5} y={4} width={17} height={40} rx={4} fill="currentColor" /><Glass x={6} y={9} width={12} height={5} /><path d="M6.5 19v21M17.5 19v21" stroke="var(--bg)" opacity={0.5} /></>,
  bus: <><rect x={3} y={2} width={18} height={44} rx={3} fill="currentColor" /><Glass x={5} y={4.5} width={14} height={4} /><rect x={8} y={14} width={8} height={6} rx={1} fill="var(--bg)" opacity={0.5} /><rect x={8} y={28} width={8} height={6} rx={1} fill="var(--bg)" opacity={0.5} /></>,
  truck: <><rect x={5} y={1.5} width={14} height={11} rx={3} fill="currentColor" /><Glass x={7} y={4} width={10} height={3.5} /><rect x={3} y={14} width={18} height={32} rx={1.5} fill="currentColor" /><path d="M3 22h18M3 30h18M3 38h18" stroke="var(--bg)" opacity={0.45} /></>,
  tanker: <><rect x={5} y={1.5} width={14} height={11} rx={3} fill="currentColor" /><Glass x={7} y={4} width={10} height={3.5} /><rect x={4} y={14} width={16} height={32} rx={8} fill="currentColor" /><circle cx={12} cy={22} r={2} fill="var(--bg)" opacity={0.6} /><circle cx={12} cy={30} r={2} fill="var(--bg)" opacity={0.6} /><circle cx={12} cy={38} r={2} fill="var(--bg)" opacity={0.6} /></>,
};

/** Drawn like another one from above. */
const LIKE: Record<string, string> = { tricycle: 'car', bicycle: 'motorbike', pickup: 'van', trailer: 'truck' };

/** A vehicle on the move, seen from above. The map turns it the way it is heading. */
const FRESH_DOT = { late: 'bg-warn', old: 'bg-muted' } as const;

/** A vehicle seen from above. `fresh`: a dot in the middle (it stays put however the truck turns) once its position is getting old. */
export function MovingPin({ type, state, selected, pulse, fresh = 'live' }: { type: string; state: MapState; selected?: boolean; pulse?: boolean; fresh?: 'live' | 'late' | 'old' }) {
  return (
    <span className={`relative isolate flex items-center justify-center ${selected ? 'h-16 w-16' : 'h-12 w-12'} ${fresh === 'old' ? 'opacity-60' : ''}`}>
      {fresh !== 'live' && <span aria-hidden className={`absolute left-1/2 top-1/2 z-10 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-bg ${FRESH_DOT[fresh]}`} />}
      {(selected || pulse) && <span aria-hidden className={`absolute inset-0 -z-10 rounded-full opacity-25 ${STATES[state].look} ${pulse ? 'animate-ping' : ''}`} />}
      <svg viewBox="0 0 24 48" aria-hidden className={`h-full drop-shadow-md ${BODY[STATES[state].tone]}`} style={{ paintOrder: 'stroke' }}>
        {FROM_ABOVE[type] ?? FROM_ABOVE[LIKE[type]] ?? FROM_ABOVE.truck}
      </svg>
    </span>
  );
}

/** One of the business's own branches. */
export const PlacePin = () => <span className="flex h-9 w-9 items-center justify-center rounded-ctl border-2 border-bg bg-brand text-brand-fg shadow-lg"><Store className="h-[18px] w-[18px]" /></span>;

/** Where a delivery is going. */
/** Whoever goes along with a load. */
export const PersonPin = () => <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-brand bg-bg text-fg shadow"><UserRound className="h-3.5 w-3.5" /></span>;
export const GoalPin = () => <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-fg bg-bg text-fg shadow"><Flag className="h-3.5 w-3.5" /></span>;

export type StopTone = 'brand' | 'ok' | 'warn' | 'bad' | 'plain';
const STOP: Record<StopTone, string> = { brand: 'border-brand text-brand', ok: 'border-ok text-ok', warn: 'border-warn text-warn', bad: 'border-bad text-bad', plain: 'border-edge text-fg' };
const DOT: Record<StopTone, string> = { brand: 'bg-brand', ok: 'bg-ok', warn: 'bg-warn', bad: 'bg-bad', plain: 'bg-fg' };
/** A numbered stop of a rider's day: the same number on the map and in the list, a dot on the bar. Fainter until the day gets there. */
export function StopPin({ tone, selected, passed, small, dot, children }: { tone: StopTone; selected?: boolean; passed?: boolean; small?: boolean; dot?: boolean; children?: ReactNode }) {
  if (dot) return <span className={`h-2.5 w-2.5 rounded-full ring-2 ring-surface ${DOT[tone]} ${passed ? '' : 'opacity-60'}`} />;
  return <span className={`flex shrink-0 items-center justify-center rounded-full border-2 bg-surface font-semibold tabular-nums ${STOP[tone]} ${small ? 'h-5 w-5 text-[11px]' : `text-xs shadow-md ${selected ? 'h-9 w-9 ring-4 ring-brand/30' : 'h-7 w-7'} ${passed ? '' : 'opacity-70'}`}`}>{children}</span>;
}
