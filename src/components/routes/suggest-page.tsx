/** Suggested routes: Atlas puts the waiting deliveries together, says why, and a person accepts each one, changes it, or leaves it. */
'use client';
import { Check, CircleDollarSign, Package, Route, Sparkles, Truck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { span } from '@/components/command/data';
import { useGet } from '@/components/platform/types';
import { Model } from '@/components/three/lazy';
import { Badge, Button, Confirm, EmptyState, FormSection, Input, ListSelect, Notice, PageHeader, Panel, Skeleton, StatCard, StatStrip, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { clock, day, money, num, todayIn } from '@/lib/format';
import { useForm, useWorkedOut } from '@/lib/records';
import { useSession } from '@/lib/session';
import { LoadMeter, nextStart } from './route-form';
import { RouteMap } from './route-map';
import { distance, numbered, SOURCE, StopDot, Suggested, Suggestions } from './types';

const keyOf = (r: Suggested) => r.shipmentIds.join();

export function SuggestPage() {
  const s = useSession();
  const router = useRouter();
  const toast = useToast();
  const zone = s.branding.timezone, today = todayIn(zone);
  const { f, set, bind } = useForm({ ...nextStart(zone), startId: '', hours: '8', stopMinutes: '15' });
  const waiting = useGet<{ starts: { id: string; name: string; onMap: boolean }[] }>(`/routes/waiting${s.branchId ? `?branchId=${s.branchId}` : ''}`);
  const usable = waiting.data?.starts.filter((x) => x.onMap) ?? [];
  const startId = usable.some((x) => x.id === f.startId) ? f.startId : usable[0]?.id ?? '';
  const hours = Number(f.hours), stop = Number(f.stopMinutes);
  // Counts up when a route was made, so the rest is worked out again.
  const [made, setMade] = useState(0);
  const ready = startId && f.day >= today && /^\d\d:\d\d$/.test(f.time) && Number.isInteger(hours) && hours >= 1 && hours <= 14 && f.stopMinutes !== '' && Number.isInteger(stop) && stop >= 0 && stop <= 240;
  const body = ready ? { day: f.day, time: f.time, startLocationId: startId, hours, stopMinutes: stop } : null;
  return (
    <div>
      <PageHeader back={{ href: '/routes', label: 'Routes' }} title="Suggested routes" subtitle="Which deliveries belong on one vehicle, and why. You decide." />
      <Panel>
        <FormSection title="For which day">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Input label="Day" type="date" min={today} {...bind('day')} />
            <Input label="Leaves at" type="time" {...bind('time')} />
            <ListSelect label="Starts at" options={usable.map((x) => ({ id: x.id, label: x.name }))} value={startId} onChange={(id) => set({ startId: id })} />
            <Input label="Longest trip, in hours" type="number" min={1} max={14} {...bind('hours')} />
            <Input label="Minutes at each stop" type="number" min={0} max={240} {...bind('stopMinutes')} />
          </div>
        </FormSection>
      </Panel>
      <div className="mt-5">
        {waiting.error && <Notice>{waiting.error}</Notice>}
        {waiting.data && !usable.length && <Panel><EmptyState title="No warehouse is on the map yet">Set the place of a warehouse first, so Atlas knows where the vehicles leave from.</EmptyState></Panel>}
        {body && <Results key={made} body={body} onMade={(n) => { toast(n === 1 ? 'Route planned.' : `${n} routes planned.`); setMade(made + 1); }} onChange={(r) => router.push(`/routes/new?${new URLSearchParams({
          shipments: r.shipmentIds.join(), day: body.day, time: body.time, start: startId, stop: String(stop), ...(r.driverId && { driver: r.driverId, driverName: r.driver ?? '' }), ...(r.vehicleId && { vehicle: r.vehicleId, vehicleName: r.vehicle ?? '' }) })}`)} />}
      </div>
    </div>
  );
}

function Results({ body, onMade, onChange }: { body: { day: string; time: string; startLocationId: string; stopMinutes: number }; onMade: (n: number) => void; onChange: (r: Suggested) => void }) {
  const s = useSession();
  const { data: d, error, busy } = useWorkedOut<Suggestions>('/routes/suggest', body);
  const [chosen, setChosen] = useState('');
  const [saving, setSaving] = useState<string>();
  const [problem, setProblem] = useState('');
  const [all, setAll] = useState(false);
  const cur = s.branding.currency, zone = s.branding.timezone;
  if (error) return <Notice>{error}</Notice>;
  if (!d) return <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-72 w-full" /><Skeleton className="h-72 w-full" /></div>;
  const shown = d.routes.find((r) => keyOf(r) === chosen) ?? d.routes[0];
  const can = (r: Suggested) => !!r.driverId && !!r.vehicleId;
  const accept = async (routes: Suggested[]) => {
    setProblem('');
    let n = 0;
    try {
      for (const r of routes) {
        setSaving(keyOf(r));
        await api('/routes', { method: 'POST', body: { day: body.day, time: body.time, startLocationId: body.startLocationId, stopMinutes: body.stopMinutes, shipmentIds: r.shipmentIds, driverId: r.driverId, vehicleId: r.vehicleId, suggested: true } });
        n++;
      }
    } catch (e) {
      setProblem(`${n ? `${n} of ${routes.length} planned. The next one was refused: ` : ''}${(e as Error).message}`);
    }
    setSaving(undefined);
    setAll(false);
    if (n === routes.length) onMade(n);
  };
  const together = d.routes.reduce((n, r) => n + r.shipmentIds.length, 0);
  return (
    <div aria-busy={busy} className={`space-y-5 transition-opacity ${busy ? 'opacity-60' : ''}`}>
      {problem && <Notice>{problem}</Notice>}
      {d.routes.length > 0 && (
        <StatStrip>
          <StatCard label="Routes" value={d.routes.length} hint={`${d.free.vehicles} vehicles and ${d.free.drivers} drivers free`} icon={<Truck />} />
          <StatCard label="Deliveries on them" value={together} hint={d.left.length ? `${d.left.length} left out` : 'Everything that is waiting'} icon={<Package />} />
          <StatCard label="Driving saved" about="The distance on these routes, compared with driving to each delivery and back on its own." value={distance(d.saves.km)} hint={`${span(d.saves.minutes)} less than one by one`} icon={<Route />} />
          {d.saves.money !== null && <StatCard label="Money saved, about" about="The kilometres saved, times what a kilometre has cost you so far. An estimate, not a promise." value={money(d.saves.money, cur)} hint="At what a km cost before" icon={<CircleDollarSign />} />}
        </StatStrip>
      )}
      {!d.routes.length && <Panel><EmptyState art={<Model kind="van" show3d={s.branding.show3d} motion={s.motion} size={120} />} title={d.left.length ? 'No route to suggest' : 'Nothing is waiting'}>{d.left.length ? 'None of the waiting deliveries can go that day. The reasons are below.' : `No delivery from ${d.start.name} waits for a vehicle.`}</EmptyState></Panel>}
      {shown && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="space-y-3 lg:order-2">
            {d.routes.length > 1 && d.routes.every(can) && <div className="flex justify-end"><Button variant="secondary" icon={<Check className="h-4 w-4" />} disabled={!!saving || busy} onClick={() => setAll(true)}>Accept all {d.routes.length}</Button></div>}
            {d.routes.map((r, i) => <SuggestionCard key={keyOf(r)} r={r} n={i + 1} zone={zone} currency={cur} open={r === shown} busy={saving === keyOf(r)} disabled={!!saving || busy} onOpen={() => setChosen(keyOf(r))} onAccept={can(r) ? () => accept([r]) : undefined} onChange={() => onChange(r)} />)}
          </div>
          <div className="lg:sticky lg:top-[var(--top)] lg:order-1">
            <Panel pad={false}><RouteMap key={keyOf(shown)} className="h-[22rem] overflow-hidden rounded-panel lg:h-[30rem]" start={d.start} stops={shown.stops} path={null} comesBack /></Panel>
            <p className="mt-2 px-1 text-xs text-muted">{SOURCE[shown.source]}</p>
          </div>
        </div>
      )}
      {d.left.length > 0 && (
        <Panel title="Left out, and why">
          <ul className="divide-y divide-line">
            {d.left.map((l) => <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2.5 text-sm"><span className="min-w-0 text-fg"><TextLink href={`/shipments/${l.id}`}>{l.number}</TextLink> {l.receiver}{l.dueBy && <span className="text-muted">, due {day(l.dueBy)}</span>}</span><span className="text-muted">{l.why}</span></li>)}
          </ul>
        </Panel>
      )}
      <Confirm open={all} onClose={() => setAll(false)} onConfirm={() => accept(d.routes)} busy={!!saving} title={`Plan all ${d.routes.length} routes?`} confirmLabel="Plan them">{together} deliveries go to these drivers and vehicles for {day(body.day)}. Nothing leaves until somebody sends it out.</Confirm>
    </div>
  );
}

function SuggestionCard({ r, n, zone, currency, open, busy, disabled, onOpen, onAccept, onChange }: { r: Suggested; n: number; zone?: string; currency: string; open: boolean; busy: boolean; disabled: boolean; onOpen: () => void; onAccept?: () => void; onChange: () => void }) {
  return (
    <Panel className={open ? 'ring-2 ring-brand' : ''}>
      <button type="button" aria-expanded={open} onClick={onOpen} className="flex w-full flex-wrap items-start justify-between gap-2 text-left">
        <span className="min-w-0">
          <span className="block font-semibold text-fg">{r.driver && r.vehicle ? `${r.driver} with ${r.vehicle}` : `Route ${n}`}</span>
          <span className="block text-sm text-muted">{r.shipmentIds.length} {r.shipmentIds.length === 1 ? 'delivery' : 'deliveries'}, {distance(r.km)}, {clock(r.leavesAt, zone)}{r.backAt && ` to ${clock(r.backAt, zone)}`}</span>
        </span>
        {r.saves.km > 0 && <Badge tone="ok">Saves {num(r.saves.km)} km{r.saves.money ? `, ${money(r.saves.money, currency)}` : ''}</Badge>}
      </button>
      {open && (
        <div className="mt-4 space-y-4">
          <ul className="space-y-1.5 rounded-ctl bg-brand-soft p-3 text-sm text-fg">{r.why.map((w) => <li key={w} className="flex gap-2"><Sparkles aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{w}</li>)}</ul>
          <ol className="space-y-2.5">
            {numbered(r.stops).map((x) => (
              <li key={x.kind + x.shipmentId} className="flex items-center gap-3 text-sm">
                <StopDot n={x.n} look={x.kind === 'pickup' ? 'pickup' : 'todo'} />
                <span className="min-w-0 flex-1"><span className="block truncate text-fg">{x.kind === 'pickup' ? `Pick up for ${x.receiver}` : x.receiver}</span><span className="block truncate text-xs text-muted">{x.address}</span></span>
                {x.arrivesAt && <span className="shrink-0 tabular-nums text-muted">{clock(x.arrivesAt, zone)}</span>}
              </li>
            ))}
          </ol>
          <LoadMeter load={r.load} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" disabled={disabled} onClick={onChange}>Change it first</Button>
            {onAccept && <Button busy={busy} disabled={disabled} onClick={onAccept}>Accept this route</Button>}
          </div>
        </div>
      )}
    </Panel>
  );
}
