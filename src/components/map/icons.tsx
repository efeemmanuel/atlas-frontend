/** How vehicles, warehouses and delivery points look on a map. */
'use client';
import { Bus, Car, CircleX, Clock, CirclePause, Factory, Flag, Fuel, Handshake, LucideIcon, Motorbike, Store, Truck, Van, Warehouse, WifiOff } from 'lucide-react';

export const VEHICLE_ICON: Record<string, LucideIcon> = { truck: Truck, van: Van, bus: Bus, tanker: Fuel, motorbike: Motorbike, car: Car, other: Truck };

export type MapState = 'failed' | 'late' | 'stopped' | 'silent' | 'on_road' | 'loading' | 'free' | 'off';
type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'neutral' | 'brand';
/** In the order the list shows them: trouble first. */
export const STATES: Record<MapState, { label: string; tone: Tone; look: string; sign?: LucideIcon }> = {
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
export const TROUBLE: MapState[] = ['failed', 'late', 'stopped', 'silent'];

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

export const PLACE_TYPES = { warehouse: 'Warehouse', store: 'Store', factory_floor: 'Factory floor', third_party_warehouse: 'Third-party warehouse' };
export type PlaceType = keyof typeof PLACE_TYPES;
const PLACE_ICON: Record<PlaceType, LucideIcon> = { warehouse: Warehouse, store: Store, factory_floor: Factory, third_party_warehouse: Handshake };

export function PlacePin({ type, inactive, selected }: { type: PlaceType; inactive?: boolean; selected?: boolean }) {
  const I = PLACE_ICON[type] ?? Warehouse;
  return (
    <span className={`flex items-center justify-center rounded-ctl border-2 border-bg shadow-lg ${inactive ? 'bg-bg text-muted' : 'bg-brand text-brand-fg'} ${selected ? 'h-11 w-11 ring-4 ring-brand-soft' : 'h-9 w-9'}`}>
      <I className="h-[18px] w-[18px]" />
    </span>
  );
}

/** Where a delivery is going. */
export const GoalPin = () => <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-fg bg-bg text-fg shadow"><Flag className="h-3.5 w-3.5" /></span>;
