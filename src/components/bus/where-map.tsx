/** Where a bus is on its way: on the passenger's ticket and on the trip in the office. */
'use client';
import { useMemo } from 'react';
import { ahead } from '@/components/command/data';
import { GoalPin, MovingPin, VehiclePin } from '@/components/map/icons';
import { PublicMap } from '@/components/map/lazy';
import type { Pin } from '@/components/map/map-view';
import { Panel } from '@/components/ui';
import { ago } from '@/lib/format';

export interface Where {
  position: { latitude: number; longitude: number; heading: number | null; seenAt: string } | null;
  destination: { latitude: number; longitude: number } | null;
  route: [number, number][] | null;
  /** What the time of arrival goes by: the traffic, the part of the way that is left, or only how long it usually takes. */
  by: 'traffic' | 'distance' | 'usual';
}
/** Said beside every time of arrival. */
export const BY = { traffic: 'with the traffic right now', distance: 'going by how far it still is', usual: 'going by how long it usually takes' };

export function WhereMap({ where: w, to, type, country, motion }: { where: Where; to: string; type: string; country: string; motion: boolean }) {
  const pins = useMemo(() => {
    const list: Pin[] = [];
    if (w.destination) list.push({ id: 'goal', lat: w.destination.latitude, lng: w.destination.longitude, label: to, node: <GoalPin />, z: 1 });
    if (w.position) {
      const { latitude, longitude, heading, seenAt } = w.position;
      list.push({ id: 'bus', lat: latitude, lng: longitude, heading, seenAt, label: 'The bus', z: 2, node: heading === null ? <VehiclePin type={type} state="on_road" selected /> : <MovingPin type={type} state="on_road" selected /> });
    }
    return list;
  }, [w, to, type]);
  if (!w.position) return null;
  return (
    <Panel pad={false}>
      <div className="h-72 sm:h-80"><PublicMap gentle country={country} motion={motion} pins={pins} trail={w.route && ahead(w.route, w.position)} /></div>
      <p className="px-4 py-3 text-xs text-muted">The driver&apos;s phone was here {ago(w.position.seenAt)}. It moves by itself; no need to reload.</p>
    </Panel>
  );
}
