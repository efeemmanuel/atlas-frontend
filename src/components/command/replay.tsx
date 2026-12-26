/**
 * Replay: one rider's day, looked back at. The way they went on the map, the bike moving along it, and what happened in plain lines.
 * The API says what happened and when nothing is known (`gaps`). There the line stops and the bike waits: nobody guesses a way.
 */
'use client';
import { ChevronLeft, ChevronRight, Pause, Play, Route } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Fragment, PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MovingPin, StopPin, StopTone, VehiclePin } from '@/components/map/icons';
import { MapView } from '@/components/map/lazy';
import type { Pin, Place } from '@/components/map/map-view';
import { RiderLink } from '@/components/record-links';
import { Button, EmptyState, Input, ListSelect, Notice, Segmented, Skeleton, TextLink } from '@/components/ui';
import { num, todayIn } from '@/lib/format';
import { useWide } from '@/lib/look';
import { useSetPageTitle } from '@/lib/page-title';
import { useSession } from '@/lib/session';
import { useLive, withQuery } from './data';

type Point = [at: number, latitude: number, longitude: number];
type StopKind = 'picked_up' | 'delivered' | 'failed' | 'returned' | 'stood' | 'place' | 'sos' | 'problem' | 'off_route';
interface Stop { at: number; until: number | null; kind: StopKind; title: string; detail: string | null; latitude: number | null; longitude: number | null; deliveries: { id: string; number: string }[] }
interface Gap { from: number; to: number; kind: 'quiet' | 'free' }
interface Day { rider: { id: string; name: string }; vehicle: { registrationNumber: string; type: string } | null; delivered: number | null; km: number; points: Point[]; stops: Stop[]; gaps: Gap[] }
interface Rider { id: string; name: string; deliveries: number | null }

/** Places are kept this long (the API). */
const DAYS = 30;
const TONE: Record<StopKind, StopTone> = { picked_up: 'brand', delivered: 'ok', failed: 'bad', returned: 'warn', stood: 'warn', place: 'plain', sos: 'bad', problem: 'bad', off_route: 'warn' };
const SPEEDS = [{ value: '60', label: 'Slow', title: 'One minute a second' }, { value: '300', label: 'Normal', title: 'Five minutes a second' }, { value: '900', label: 'Fast', title: 'A quarter of an hour a second' }] as const;
type Speed = (typeof SPEEDS)[number]['value'];
/** A time without a place is over in about this many seconds, however long it was. */
const SKIP = 1.2;
const PANEL = 404;

const later = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const place = (p: Point): Place => ({ lat: p[1], lng: p[2] });
const metres = (a: Place, b: Place) => Math.hypot((a.lat - b.lat) * 111_195, (a.lng - b.lng) * 111_195 * Math.cos((a.lat * Math.PI) / 180));
const bearing = (a: Place, b: Place) => ((Math.atan2((b.lng - a.lng) * Math.cos((a.lat * Math.PI) / 180), b.lat - a.lat) * 180) / Math.PI + 360) % 360;
/** The last one at or before that second, or -1. */
function before(points: Point[], t: number) {
  let low = -1, high = points.length - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (points[mid][0] <= t) low = mid;
    else high = mid - 1;
  }
  return low;
}

export function Replay() {
  const s = useSession();
  const router = useRouter();
  const query = useSearchParams();
  const today = todayIn(s.branding.timezone);
  useSetPageTitle({ title: 'Replay', own: true, crumbs: [{ label: 'Live map', href: '/command-center' }, { label: 'Replay' }] });
  const asked = query.get('day') ?? '';
  const day = /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked <= today ? asked : today;
  const riders = useLive<{ data: Rider[] }>(withQuery('/fleet-map/replay', { day, branchId: s.branchId }), 300);
  const list = riders.data?.data;
  // Nobody asked for: the first one who has something that day, so the page is never empty without a reason.
  const id = query.get('rider') || list?.[0]?.id || '';
  const got = useLive<Day>(id ? withQuery(`/fleet-map/replay/${encodeURIComponent(id)}`, { day }) : null, 120);
  const go = (next: { day?: string; rider?: string }) => router.replace(withQuery('/command-center/replay', { day: next.day ?? day, rider: next.rider ?? query.get('rider') ?? '' }), { scroll: false });

  const known = list ?? [];
  const options = known.map((r) => ({ id: r.id, label: r.name, note: r.deliveries ? `${r.deliveries} delivered` : undefined }));
  if (got.data && !known.some((r) => r.id === got.data!.rider.id)) options.unshift({ id: got.data.rider.id, label: got.data.rider.name, note: undefined });
  const head = (
    <div className="space-y-3 border-b border-line p-4">
      <h1 className="text-lg font-semibold tracking-tight text-fg">Replay</h1>
      <ListSelect label="Rider" hideLabel placeholder="Choose a rider" empty="No rider has anything on this day." options={options} value={id} onChange={(rider) => go({ rider })} />
      <div className="flex items-center gap-1.5">
        <Button size="icon" variant="ghost" aria-label="The day before" disabled={day <= later(today, 1 - DAYS)} icon={<ChevronLeft className="h-4 w-4" />} onClick={() => go({ day: later(day, -1) })} />
        <div className="min-w-0 flex-1"><Input type="date" aria-label="Day" min={later(today, 1 - DAYS)} max={today} value={day} onChange={(e) => e.target.value && go({ day: e.target.value })} /></div>
        <Button size="icon" variant="ghost" aria-label="The day after" disabled={day >= today} icon={<ChevronRight className="h-4 w-4" />} onClick={() => go({ day: later(day, 1) })} />
      </div>
    </div>
  );
  const problem = got.error || riders.error;
  if (got.data && (got.data.points.length || got.data.stops.length)) return <Film key={`${got.data.rider.id} ${day}`} x={got.data} head={head} />;
  return (
    <Frame map={<MapView pins={[]} buttons="bottom-right" />} head={head}>
      {problem ? <div className="p-4"><Notice>{problem}</Notice></div> : got.loading || riders.loading ? <div className="space-y-3 p-4"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
        : <EmptyState title={got.data ? `Nothing recorded for ${got.data.rider.name}` : 'Nothing recorded on this day'} icon={<Route />}>Riders show here on days they had a delivery. The way they went is kept for {DAYS} days, when they share their position.{known.length > 0 && ' Somebody else had one: choose them above.'}</EmptyState>}
    </Frame>
  );
}

/** The map with a panel over it; on a phone the panel lies under the map. */
function Frame({ map, head, player, children }: { map: React.ReactNode; head: React.ReactNode; player?: React.ReactNode; children: React.ReactNode }) {
  const wide = useWide();
  if (!wide)
    return (
      <div className="bleed flex flex-col">
        <div className="relative min-h-0 flex-[0_0_38dvh]">{map}</div>
        <div className="relative z-10 -mt-4 flex min-h-0 flex-1 flex-col rounded-t-panel bg-surface shadow-[var(--shadow-float)]">
          {player && <div className="border-b border-line p-4 pb-3">{player}</div>}
          <div className="min-h-0 flex-1 overflow-y-auto">{head}{children}</div>
        </div>
      </div>
    );
  return (
    <div className="bleed relative">
      {map}
      <section aria-label="Replay" className="panel solid absolute left-4 top-4 z-20 flex max-h-[calc(100%-2rem)] w-[372px] flex-col overflow-hidden">{head}<div className="min-h-0 overflow-y-auto">{children}</div></section>
      {player && <div className="absolute bottom-6 right-16 z-20 flex justify-center" style={{ left: PANEL }}><div className="panel solid w-full max-w-3xl p-4 pb-3">{player}</div></div>}
    </div>
  );
}

function Film({ x, head }: { x: Day; head: React.ReactNode }) {
  const s = useSession();
  const wide = useWide();
  const { points, stops, gaps } = x;
  const from = Math.min(...points.slice(0, 1).map((p) => p[0]), ...stops.slice(0, 1).map((p) => p.at));
  const to = Math.max(...points.slice(-1).map((p) => p[0]), ...stops.map((p) => p.at), ...gaps.map((g) => g.to));
  const [t, setT] = useState(from);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>('300');
  const [focus, setFocus] = useState<Place | null>(null);
  const [fit, setFit] = useState(0);
  const now = Math.min(Math.max(t, from), to);
  const running = playing && now < to;

  useEffect(() => {
    if (!running) return;
    let last = performance.now(), frame = 0;
    const step = (at: number) => {
      const passed = Math.min(0.1, (at - last) / 1000); // a tab that was hidden doesn't jump
      last = at;
      setT((v) => {
        const gap = gaps.find((g) => v >= g.from && v < g.to);
        return Math.min(to, v + passed * (gap ? Math.max(Number(speed), (gap.to - gap.from) / SKIP) : Number(speed)));
      });
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [running, speed, gaps, to]);

  const clock = useMemo(() => {
    const f = new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone: s.branding.timezone });
    return (at: number) => f.format(new Date(at * 1000));
  }, [s.branding.timezone]);

  // ------------------------------------------------ the way: in pieces, one for each time it is known
  const way = useMemo(() => {
    const pieces: Point[][] = [[]];
    for (const p of points) {
      const last = pieces.at(-1)!.at(-1);
      if (last && gaps.some((g) => g.from === last[0])) pieces.push([]);
      pieces.at(-1)!.push(p);
    }
    return pieces;
  }, [points, gaps]);
  const whole = useMemo(() => way.map((piece) => piece.map(place)), [way]);
  const gap = gaps.find((g) => now >= g.from && now < g.to);
  const i = before(points, now);
  const a = points[i], b = points[i + 1];
  const k = a && b && !gap ? (now - a[0]) / (b[0] - a[0]) : 0;
  const here: Place | null = a ? { lat: a[1] + (b ? (b[1] - a[1]) * k : 0), lng: a[2] + (b ? (b[2] - a[2]) * k : 0) } : null;
  const driven = here ? way.filter((piece) => piece.length && piece[0][0] <= now).map((piece) => [...piece.filter((p) => p[0] <= now).map(place), ...(piece.includes(a) ? [here] : [])]) : null;
  /** The way it faces: from the last two places it really moved between. */
  const heading = useMemo(() => {
    for (let n = i; n >= 0; n--) {
      const [p, q] = [points[n], points[n + 1]];
      if (q && !gaps.some((g) => g.from === p[0]) && metres(place(p), place(q)) > 25) return bearing(place(p), place(q));
    }
    return 0;
  }, [points, gaps, i]);

  // ------------------------------------------------ the stops: a number on the map, the same one in the list
  const numbered = useMemo(() => { let n = 0; return stops.map((stop) => ({ ...stop, n: stop.latitude === null ? null : ++n })); }, [stops]);
  const at = numbered.findLastIndex((stop) => stop.at <= now);
  const jump = useCallback((stop: Stop) => {
    setPlaying(false);
    setT(stop.at);
    if (stop.latitude !== null) setFocus({ lat: stop.latitude, lng: stop.longitude! });
  }, []);
  const stopPins = useMemo(() => {
    const spots: { at: Place; stops: typeof numbered }[] = [];
    for (const stop of numbered) {
      if (stop.latitude === null) continue;
      const p = { lat: stop.latitude, lng: stop.longitude! }, spot = spots.find((z) => metres(z.at, p) < 60);
      if (spot) spot.stops.push(stop);
      else spots.push({ at: p, stops: [stop] });
    }
    return spots;
  }, [numbered]);
  const pins: Pin[] = stopPins.map(({ at: p, stops: here }) => {
    const on = here.some((stop) => stop === numbered[at]);
    const shown = here.findLast((stop) => stop.at <= now) ?? here[0];
    return {
      id: `stop ${here[0].n}`, ...p, z: on ? 4 : 2, label: here.map((stop) => `${clock(stop.at)} ${stop.title}`).join(', '), onClick: () => jump(here.find((stop) => stop.at > now) ?? here[0]),
      node: <StopPin tone={TONE[shown.kind]} selected={on} passed={here[0].at <= now}>{here.length > 1 ? `${here[0].n}+` : here[0].n}</StopPin>,
    };
  });
  if (here) {
    const type = x.vehicle?.type ?? 'motorbike';
    pins.push({ id: 'rider', ...here, z: 5, label: `${x.rider.name}, ${clock(now)}`, heading: gap ? null : heading, node: gap ? <VehiclePin type={type} state="silent" /> : <MovingPin type={type} state="on_road" selected /> });
  }

  const press = () => {
    if (focus) { setFocus(null); setFit((n) => n + 1); } // the whole day again, so the bike doesn't drive out of the picture
    if (now >= to) setT(from);
    setPlaying(!running);
  };
  const quiet = useCallback((g: Gap) => (g.kind === 'quiet' ? `No signal from ${clock(g.from)} to ${clock(g.to)}` : `Nothing to deliver from ${clock(g.from)} to ${clock(g.to)}`), [clock]);
  const saying = gap ? quiet(gap) : at >= 0 ? numbered[at].title : 'The day begins';

  const player = to > from && (
    <div role="group" aria-label="Player">
      <div className="flex items-center gap-3">
        <Button size="icon" aria-label={running ? 'Pause' : 'Play'} icon={running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} onClick={press} />
        <span className="w-14 text-lg font-semibold tabular-nums text-fg">{clock(now)}</span>
        <span className="min-w-0 flex-1 truncate text-sm text-muted">{saying}</span>
        {wide && <Segmented label="Speed" value={speed} onChange={setSpeed} items={[...SPEEDS]} />}
      </div>
      <Bar from={from} to={to} now={now} gaps={gaps} stops={numbered} clock={clock} onTime={(v) => { setPlaying(false); setT(v); }} onStop={jump} />
      <div className="flex items-center justify-between text-xs tabular-nums text-muted">
        <span>{clock(from)}</span>
        {!wide && <Segmented label="Speed" value={speed} onChange={setSpeed} items={[...SPEEDS]} />}
        <span>{clock(to)}</span>
      </div>
    </div>
  );

  // ------------------------------------------------ the lines: stops and the times nobody knows about, in order
  const lines = useMemo(() => [...numbered.map((stop, n) => ({ at: stop.at, stop, n })), ...gaps.map((g) => ({ at: g.from, gap: g }))].sort((p, q) => p.at - q.at), [numbered, gaps]);
  const open = s.can('shipments.view');
  // Drawn again only when it gets to another line, not for every frame.
  const list = useMemo(() => (
    <ol className="p-2">
      {lines.map((l) => ('gap' in l ? (
        <li key={`gap ${l.at}`} className="flex gap-3 px-2 py-2 text-sm text-muted">
          <span className="w-10 shrink-0 tabular-nums">{clock(l.at)}</span>
          <span aria-hidden className="mx-[9px] w-0 shrink-0 border-l-2 border-dashed border-line" />
          <span>{quiet(l.gap)}{l.gap.kind === 'quiet' && <span className="block text-xs">Their page was closed, or the phone had no network.</span>}</span>
        </li>
      ) : <Line key={`stop ${l.n}`} stop={l.stop} time={clock(l.at)} on={l.n === at} open={open} onPress={() => jump(l.stop)} />))}
    </ol>
  ), [lines, at, clock, quiet, open, jump]);
  const facts = [x.delivered !== null && `${x.delivered} delivered`, x.km > 0 && `${num(x.km)} km`, x.vehicle?.registrationNumber].filter(Boolean).join(' · ');
  return (
    <Frame head={head} player={player || undefined} map={<MapView still pins={pins} way={whole} trail={driven} focus={focus} fit={fit} buttons={wide ? 'bottom-right' : 'top-right'} covered={wide ? { left: 0.28, right: 0, top: 0, bottom: 0.16 } : { left: 0, right: 0, top: 0, bottom: 0.05 }} />}>
      <p className="flex flex-wrap items-baseline gap-x-2 px-4 pt-3 text-sm"><span className="font-medium text-fg"><RiderLink id={x.rider.id}>{x.rider.name}</RiderLink></span><span className="text-muted">{facts}</span></p>
      {!points.length && <div className="px-4 pt-3"><Notice tone="info">{x.rider.name.split(' ')[0]} shared no position on this day, so the way can&apos;t be shown.</Notice></div>}
      {list}
    </Frame>
  );
}

function Line({ stop, time, on, open, onPress }: { stop: Stop & { n: number | null }; time: string; on: boolean; open: boolean; onPress: () => void }) {
  const row = useRef<HTMLLIElement>(null);
  // While it plays, the line it is at stays in sight inside the panel; the page itself doesn't move.
  useEffect(() => {
    const box = row.current?.closest<HTMLElement>('.overflow-y-auto');
    if (!on || !box || !row.current) return;
    const [r, b] = [row.current.getBoundingClientRect(), box.getBoundingClientRect()];
    if (r.top < b.top) box.scrollTop -= b.top - r.top + 8;
    else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom + 8;
  }, [on]);
  return (
    <li ref={row} className={`rounded-ctl ${on ? 'bg-brand-soft' : ''}`}>
      <button type="button" aria-current={on || undefined} onClick={onPress} className="flex w-full gap-3 rounded-ctl px-2 pb-1 pt-2 text-left text-sm outline-none hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brand">
        <span className="w-10 shrink-0 tabular-nums text-muted">{time}</span>
        <StopPin small tone={TONE[stop.kind]} passed>{stop.n ?? '·'}</StopPin>
        <span className="min-w-0"><span className="block font-medium text-fg">{stop.title}</span>{stop.detail && <span className="block text-muted">{stop.detail}</span>}</span>
      </button>
      <p className="flex flex-wrap gap-x-3 pb-2 pl-[92px] text-xs">{open && stop.deliveries.map((d) => <Fragment key={d.id}><TextLink href={`/shipments/${d.id}`}>{d.number}</TextLink></Fragment>)}</p>
    </li>
  );
}

/** The day as one bar: a dot for each stop, a broken part where nothing is known. Drag it, or use the arrow keys. */
function Bar({ from, to, now, gaps, stops, clock, onTime, onStop }: { from: number; to: number; now: number; gaps: Gap[]; stops: (Stop & { n: number | null })[]; clock: (at: number) => string; onTime: (at: number) => void; onStop: (stop: Stop) => void }) {
  const at = (v: number) => `${((v - from) / (to - from)) * 100}%`;
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    onTime(from + Math.min(1, Math.max(0, (e.clientX - left) / width)) * (to - from));
  };
  const step: Record<string, number> = { ArrowRight: 60, ArrowUp: 60, ArrowLeft: -60, ArrowDown: -60, PageUp: 900, PageDown: -900, Home: -Infinity, End: Infinity };
  return (
    <div className="relative my-1 h-9 select-none">
      <div
        role="slider" tabIndex={0} aria-label="Time of day" aria-valuemin={from} aria-valuemax={to} aria-valuenow={Math.round(now)} aria-valuetext={clock(now)}
        className="absolute inset-0 cursor-pointer touch-none rounded-ctl outline-none focus-visible:ring-2 focus-visible:ring-brand"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag(e); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e); }}
        onKeyDown={(e) => { if (!(e.key in step)) return; e.preventDefault(); onTime(Math.min(to, Math.max(from, now + step[e.key]))); }}
      >
        <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-line" />
        <span className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-brand" style={{ width: at(now) }} />
        {gaps.map((g) => <span key={g.from} className="absolute top-1/2 h-1 -translate-y-1/2 border-t-2 border-dashed border-edge bg-surface" style={{ left: at(g.from), width: `calc(${at(g.to)} - ${at(g.from)})` }} />)}
      </div>
      {stops.map((stop, n) => (
        <button
          key={n} type="button" tabIndex={-1} aria-label={`${clock(stop.at)} ${stop.title}`} title={`${clock(stop.at)} ${stop.title}`} onClick={() => onStop(stop)}
          className="absolute top-1/2 flex h-6 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center" style={{ left: at(stop.at) }}
        ><StopPin dot tone={TONE[stop.kind]} passed={stop.at <= now} /></button>
      ))}
      <span aria-hidden className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-brand shadow" style={{ left: at(now) }} />
    </div>
  );
}
