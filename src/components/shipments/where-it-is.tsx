/**
 * On a delivery that is on its way: where the goods are now, whose phone says so, and what to do when it is silent.
 * A phone shares its place only while its page is open, so an old place is normal: always say how old it is.
 */
'use client';
import { Link2, MessageCircle } from 'lucide-react';
import { useLive } from '@/components/command/data';
import type { Step } from '@/components/map/drive';
import { GoalPin, MovingPin, PersonPin, VehiclePin } from '@/components/map/icons';
import { MapView } from '@/components/map/lazy';
import type { Pin } from '@/components/map/map-view';
import { Badge, Button, Fact, Facts, Notice, Panel, Skeleton } from '@/components/ui';
import { ago, isHidden, when } from '@/lib/format';
import { useSession } from '@/lib/session';
import { Shipment } from './types';

interface Spot { latitude: number; longitude: number; seenAt: string }
export interface Where {
  onRoad: boolean;
  signal: 'none' | 'live' | 'lost';
  lastHeardAt: string | null;
  truck: (Spot & { heading: number | null; recent?: Step[] | null; accuracyM: number | null; source: 'driver' | 'follower'; type: string | null }) | null;
  follower: { id: string; name: string; latitude: number | null; longitude: number | null; seenAt: string | null } | null;
  apartKm: number | null;
  arrival: { at: string; kmLeft: number; traffic: boolean } | null;
  /** A rider from outside hasn't said yet that this one is next. */
  othersFirst?: boolean;
  destination: { latitude: number; longitude: number } | null;
  driverLink: boolean;
}

/** Opens WhatsApp with the words filled in; without a number the person picks who gets it. */
export const whatsapp = (phone: string | null | undefined, text: string) =>
  window.open(`https://wa.me/${!phone || isHidden(phone) ? '' : phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');

const SIGNAL = { live: { label: 'Live', tone: 'ok' }, lost: { label: 'No signal', tone: 'warn' }, none: { label: 'Not shared yet', tone: 'neutral' } } as const;

export function WhereItIs({ shipment: x, driver, onLink, version }: { shipment: Shipment; driver: { name: string | null; phone: string | null }; onLink?: () => void; version: number }) {
  const s = useSession();
  const { data: w, error } = useLive<Where>(`/shipments/${x.id}/where`, 20, version);
  if (!w) return error ? <Notice>{error}</Notice> : <Panel title="Where it is"><Skeleton className="h-24 w-full" /></Panel>;

  const pins: Pin[] = [];
  if (w.destination) pins.push({ id: 'goal', lat: w.destination.latitude, lng: w.destination.longitude, label: 'Where it goes', node: <GoalPin />, z: 1 });
  const t = w.onRoad ? w.truck : null;
  if (t) {
    const state = w.signal === 'live' ? 'on_road' : 'silent';
    pins.push({ id: 'truck', lat: t.latitude, lng: t.longitude, heading: t.heading, seenAt: t.seenAt, recent: t.recent, z: 3, label: `The rider, ${ago(t.seenAt)}`, node: t.heading === null ? <VehiclePin type={t.type ?? 'motorbike'} state={state} selected /> : <MovingPin type={t.type ?? 'motorbike'} state={state} selected /> });
  }
  const f = w.follower;
  // One phone standing in for the rider would only draw the same place twice.
  if (w.onRoad && f?.latitude != null && f.longitude != null && t?.source !== 'follower') pins.push({ id: 'follower', lat: f.latitude, lng: f.longitude, z: 2, label: `${f.name}, ${ago(f.seenAt!)}`, node: <PersonPin /> });

  const first = driver.name?.split(' ')[0];
  const ask = () => whatsapp(driver.phone, `Hello${first ? ` ${first}` : ''}, this is ${s.branding.name}. Please open your link for delivery ${x.number} and tap "Send where I am now". Thank you.`);
  return (
    <Panel
      title="Where it is"
      action={
        <div className="flex flex-wrap items-center gap-2">
          {w.onRoad && <Badge tone={SIGNAL[w.signal].tone}>{SIGNAL[w.signal].label}</Badge>}
          {onLink && w.driverLink && w.onRoad && w.signal !== 'live' && <Button size="sm" variant="secondary" icon={<MessageCircle className="h-3.5 w-3.5" />} onClick={ask}>Ask on WhatsApp</Button>}
          {onLink && <Button size="sm" variant="secondary" icon={<Link2 className="h-3.5 w-3.5" />} onClick={onLink}>{w.driverLink ? 'New rider link' : 'Send the rider a link'}</Button>}
        </div>
      }
    >
      <div className="space-y-4">
        {error && <Notice tone="warn">No connection right now. This is the last we heard.</Notice>}
        {w.apartKm !== null && <Notice tone="bad" title={`The rider and ${f?.name} are ${w.apartKm} km apart`}>Both phones were heard at the same moment, from different places. Call them both.</Notice>}
        {w.onRoad && w.signal === 'lost' && <Notice tone="warn" title={`Last heard ${ago(w.lastHeardAt!)}`}>Often the page was only closed, or there is no network. Ask the rider to open the link again.</Notice>}
        <p className="text-sm text-muted">
          {!w.onRoad
            ? w.driverLink ? 'The rider has a link. The place shows here once it leaves and they share it.' : 'Send the rider a link, so you can see where the goods are once they leave.'
            : t ? `Seen here ${ago(t.seenAt)}, from ${t.source === 'follower' ? `${f?.name ?? 'the follower'}’s phone` : 'the rider’s phone'}.`
            : w.driverLink ? 'The rider has a link and has not shared a place yet.' : 'Nobody can share a place yet: the rider has no link.'}
        </p>
        {t && <div className="h-72 overflow-hidden rounded-ctl"><MapView gentle pins={pins} line={w.destination && [{ lat: t.latitude, lng: t.longitude }, { lat: w.destination.latitude, lng: w.destination.longitude }]} /></div>}
        {(w.arrival || f) && (
          <Facts>
            {w.arrival && <Fact label="Should arrive">{when(w.arrival.at, s.branding.timezone)} · {w.arrival.kmLeft} km left, {w.arrival.traffic ? 'with the traffic right now' : 'a rough guess from the distance'}{w.othersFirst && '. Later if they go to others first: they haven’t pressed “I’m going there now”'}</Fact>}
            {f && <Fact label="Goes along">{f.name}{w.onRoad && (f.seenAt ? ` · seen ${ago(f.seenAt)}` : ' · has not shared a place yet')}</Fact>}
          </Facts>
        )}
      </div>
    </Panel>
  );
}
