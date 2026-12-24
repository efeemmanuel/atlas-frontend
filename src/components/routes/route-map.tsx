/** The route on the map: where it starts, its numbered stops, the road between, and the vehicle while it is out. */
'use client';
import { MovingPin, PlacePin } from '@/components/map/icons';
import { MapView } from '@/components/map/lazy';
import type { Pin, Place } from '@/components/map/map-view';
import { Stop, stopPins } from './types';

export function RouteMap({ start, stops, path, comesBack, vehicle, fit, className = 'h-80' }: {
  start: { name: string; lat: number; lng: number } | null; stops: Stop[]; path: [number, number][] | null; comesBack: boolean; fit?: number; className?: string;
  vehicle?: { label: string; type: string; lat: number; lng: number; heading: number | null; seenAt: string } | null;
}) {
  const at: Place[] = stops.flatMap((s) => (s.lat !== null && s.lng !== null ? [{ lat: s.lat, lng: s.lng }] : []));
  const pins: Pin[] = [
    ...(start ? [{ id: 'start', lat: start.lat, lng: start.lng, label: `Starts at ${start.name}`, node: <PlacePin type="warehouse" /> }] : []),
    ...stopPins(stops),
    ...(vehicle ? [{ id: 'vehicle', lat: vehicle.lat, lng: vehicle.lng, heading: vehicle.heading ?? 0, seenAt: vehicle.seenAt, z: 200, label: vehicle.label, node: <MovingPin type={vehicle.type} state="on_road" selected /> }] : []),
  ];
  const straight = start ? [start, ...at, ...(comesBack && at.length ? [start] : [])] : at;
  return (
    <div className={className}>
      <MapView gentle pins={pins} fit={fit} trail={path?.map(([lat, lng]) => ({ lat, lng })) ?? null} line={path ? null : straight} />
    </div>
  );
}
