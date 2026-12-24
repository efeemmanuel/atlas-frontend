/** Replay: slide back through a day and watch where the vehicles went. */
'use client';
import { Pause, Play, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Pin, Place } from '@/components/map/map-view';
import { VehiclePin } from '@/components/map/icons';
import { Button, Input, Segmented } from '@/components/ui';
import { todayIn } from '@/lib/format';
import { useSession } from '@/lib/session';
import { useLive, withQuery } from './data';

type Point = [at: number, latitude: number, longitude: number];
interface Trail { items: { id: string; registrationNumber: string; type: string; points: Point[] }[] }

/** Longer than this without a point and we don't know the way it took: it waits at the last one. */
const GAP = 10 * 60;
const QUIET = 15 * 60;

/** Where it was at that second, sliding between the two nearest points. Undefined before the first one. */
function placeAt(points: Point[], t: number): (Place & { quiet: boolean }) | undefined {
  let low = 0;
  let high = points.length - 1;
  if (!points.length || points[0][0] > t) return undefined;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (points[mid][0] <= t) low = mid;
    else high = mid - 1;
  }
  const [a, b] = [points[low], points[low + 1]];
  const k = b && b[0] - a[0] <= GAP ? (t - a[0]) / (b[0] - a[0]) : 0;
  return { lat: a[1] + (b ? (b[1] - a[1]) * k : 0), lng: a[2] + (b ? (b[2] - a[2]) * k : 0), quiet: k === 0 && t - a[0] > QUIET };
}

const back = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

export function useReplay(on: boolean, picked: string | null, onPick: (id: string) => void) {
  const s = useSession();
  const today = todayIn(s.branding.timezone);
  const [day, setDay] = useState(today);
  const [t, setT] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<'60' | '300' | '900'>('300');
  const got = useLive<Trail>(on && day ? withQuery('/fleet-map/trail', { day, branchId: s.branchId }) : null, 300);
  const items = useMemo(() => got.data?.items ?? [], [got.data]);
  const from = items.length ? Math.min(...items.map((i) => i.points[0][0])) : 0;
  const to = items.length ? Math.max(...items.map((i) => i.points.at(-1)![0])) : 0;
  const now = Math.min(Math.max(t ?? from, from), to);
  const running = on && playing && now < to;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setT((v) => Math.min((v ?? from) + Number(speed) / 10, to)), 100);
    return () => clearInterval(timer);
  }, [running, speed, from, to]);

  const pins: Pin[] = [];
  let trail: Place[] | null = null;
  if (on) {
    for (const i of items) {
      const p = placeAt(i.points, now);
      if (!p) continue;
      pins.push({ id: i.id, lat: p.lat, lng: p.lng, label: i.registrationNumber, z: picked === i.id ? 5 : 2, onClick: () => onPick(i.id), node: <VehiclePin type={i.type} state={p.quiet ? 'silent' : 'on_road'} selected={picked === i.id} /> });
      if (picked === i.id) trail = [...i.points.filter((x) => x[0] <= now).map((x) => ({ lat: x[1], lng: x[2] })), { lat: p.lat, lng: p.lng }];
    }
  }
  const clock = (at: number) => new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone: s.branding.timezone }).format(new Date(at * 1000));

  const bar = (onClose: () => void) => (
    <div className="panel flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2" role="group" aria-label="Replay">
      <div className="w-40"><Input type="date" aria-label="Day" min={back(today, 29)} max={today} value={day} onChange={(e) => { setDay(e.target.value); setT(null); setPlaying(false); }} /></div>
      {items.length ? (
        <>
          <Button size="icon" aria-label={running ? 'Pause' : 'Play'} icon={running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} onClick={() => { if (now >= to) setT(from); setPlaying(!running); }} />
          <span className="text-lg font-semibold tabular-nums text-fg" aria-live="off">{clock(now)}</span>
          <input type="range" aria-label="Time of day" aria-valuetext={clock(now)} min={from} max={to} step={30} value={now} onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }} className="h-8 min-w-40 flex-1 cursor-pointer accent-brand" />
          <span className="text-xs tabular-nums text-muted">{clock(to)}</span>
          <Segmented label="Speed" value={speed} onChange={setSpeed} items={[{ value: '60', label: 'Slow', title: 'One minute a second' }, { value: '300', label: 'Normal', title: 'Five minutes a second' }, { value: '900', label: 'Fast', title: 'A quarter of an hour a second' }]} />
        </>
      ) : (
        <p className="flex-1 text-sm text-muted">{got.error || (got.loading ? 'Loading…' : 'Nothing was recorded on this day. Movements are kept for 30 days, from drivers who share their position.')}</p>
      )}
      <Button size="icon" variant="ghost" aria-label="Back to live" title="Back to live" icon={<X className="h-4 w-4" />} onClick={onClose} />
    </div>
  );
  return { pins, trail, bar, ready: on && items.length > 0 };
}
