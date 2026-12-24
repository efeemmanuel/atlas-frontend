/** Plan a route: choose the shipments, Atlas finds the best order, a person decides. */
'use client';
import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { span } from '@/components/command/data';
import { Driver, Vehicle } from '@/components/fleet/types';
import { useGet } from '@/components/platform/types';
import { Button, Checkbox, EmptyState, Fact, Facts, FormPage, FormSection, Input, ListSelect, Meter, Notice, Option, Panel, SearchBox, SearchSelect, Skeleton, Switch, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { clock, day, money, num, todayIn, toLocalInput } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { RouteMap } from './route-map';
import { StopList } from './stop-list';
import { distance, FullRoute, loadText, Preview, SOURCE, stopKey, totalTime, usePreview } from './types';

interface Waiting { id: string; number: string; receiver: string; address: string | null; dueBy: string | null; kg: number; lat: number | null; items: { name: string; quantity: number; unit: string | null }[] | null }
type Order = { shipmentId: string; kind: 'pickup' | 'drop' }[];

/** Eight in the morning, or a quarter of an hour that is still to come; in the evening, tomorrow. */
export function nextStart(zone?: string) {
  const at = toLocalInput(new Date(Date.now() + 29 * 60_000).toISOString(), zone), hour = Number(at.slice(11, 13));
  if (hour >= 19) return { day: toLocalInput(new Date(Date.now() + 86_400_000).toISOString(), zone).slice(0, 10), time: '08:00' };
  return { day: at.slice(0, 10), time: hour < 8 ? '08:00' : `${at.slice(11, 14)}${String(Math.floor(Number(at.slice(14, 16)) / 15) * 15).padStart(2, '0')}` };
}

/** What a new route starts with when it comes from another screen. */
export interface RouteStart { day?: string; time?: string; startId?: string; stopMinutes?: string; driver?: Option | null; vehicle?: Option | null }

export function RouteForm({ route, chosen = [], from, onClose, onSaved }: { route?: FullRoute; chosen?: string[]; from?: RouteStart; onClose: () => void; onSaved: (id: string) => void }) {
  const s = useSession();
  const toast = useToast();
  const zone = s.branding.timezone, today = todayIn(zone);
  const { busy, error, run } = useSave();
  const waiting = useGet<{ data: Waiting[]; most: number; starts: { id: string; name: string; onMap: boolean }[] }>(`/routes/waiting?${new URLSearchParams({ ...(s.branchId && { branchId: s.branchId }), ...(route && { routeId: route.id }) })}`);
  const [search, setSearch] = useState('');
  const { f, set, bind, dirty } = useForm({
    ...(route ? { day: route.day, time: clock(route.leavesAt, zone).slice(0, 5) } : { ...nextStart(zone), ...(from?.day && from.day >= today && { day: from.day }), ...(from?.time && { time: from.time }) }),
    startId: route?.startLocationId ?? from?.startId ?? '',
    comesBack: route?.comesBack ?? true, stopMinutes: String(route?.stopMinutes ?? from?.stopMinutes ?? 15), note: route?.note ?? '',
    ids: route ? [...new Set(route.stops.map((x) => x.shipmentId))] : chosen,
    order: (route?.ownOrder ? route.stops.map(({ shipmentId, kind }) => ({ shipmentId, kind })) : null) as Order | null,
    driver: (route?.driverId ? { id: route.driverId, label: route.driver ?? 'Assigned' } : from?.driver ?? null) as Option | null,
    vehicle: (route?.vehicleId ? { id: route.vehicleId, label: route.vehicle ?? 'Assigned' } : from?.vehicle ?? null) as Option | null,
  });
  const starts = waiting.data?.starts ?? [];
  // What was chosen from another page may have left in the meantime.
  const ids = waiting.data ? f.ids.filter((id) => waiting.data!.data.some((x) => x.id === id)) : f.ids;
  const usable = starts.filter((x) => x.onMap);
  const startId = f.startId || (usable.length === 1 ? usable[0].id : '');
  const ready = startId && ids.length > 0 && f.day >= today && /^\d\d:\d\d$/.test(f.time);
  const ask = ready ? { day: f.day, time: f.time, startLocationId: startId, comesBack: f.comesBack, stopMinutes: Number(f.stopMinutes) || 0, shipmentIds: ids, ...(f.order && { order: f.order }) } : null;
  const plan = usePreview(ask && { ...ask, ...(f.vehicle && { vehicleId: f.vehicle.id }), ...(route && { routeId: route.id }) });
  const p = plan.data;

  const rows = waiting.data?.data ?? [];
  const q = search.trim().toLowerCase();
  const shown = rows.filter((x) => !q || [x.number, x.receiver, x.address].some((t) => t?.toLowerCase().includes(q)));
  // Another choice of shipments: the best order is worked out afresh.
  const pick = (ids: string[]) => set({ ids, order: null });
  const move = (from: number, to: number) => {
    if (!p) return;
    const next: Order = p.stops.map(({ shipmentId, kind }) => ({ shipmentId, kind }));
    next.splice(to, 0, ...next.splice(from, 1));
    const bad = next.some((x, i) => x.kind === 'drop' && next.findIndex((y) => y.kind === 'pickup' && y.shipmentId === x.shipmentId) > i);
    if (bad) return toast('Goods have to be picked up before they are delivered.');
    set({ order: next });
  };
  const save = () => run(async () => {
    // Without all of these there is nothing to send, and the API could only complain about the first field it misses.
    if (!startId) throw new Error('Choose the warehouse this route starts at.');
    if (!ids.length) throw new Error('Choose at least one shipment for this route.');
    if (f.day < today) throw new Error('Choose today or a later day.');
    if (!ask) throw new Error('Enter the time it leaves.');
    const { id } = await api<{ id: string }>(route ? `/routes/${route.id}` : '/routes', { method: route ? 'PUT' : 'POST', body: { ...ask, driverId: f.driver?.id, vehicleId: f.vehicle?.id, ...(f.note.trim() && { note: f.note }) } });
    toast(route ? 'Route changed.' : 'Route planned.');
    onSaved(id);
  });
  const assignable = (kind: string) => (term: string) => `/${kind}/assignable?date=${f.day}${f.day > today ? '&onTripToo=true' : ''}&q=${term}`;
  if (!s.can('drivers.view') || !s.can('vehicles.view')) return <Notice tone="warn">To plan a route you also need to see drivers and vehicles. Ask an administrator to add these to your role.</Notice>;

  return (
    <FormPage
      back={{ href: route ? `/routes/${route.id}` : '/routes', label: route ? route.number : 'Routes' }} title={route ? `Change ${route.number}` : 'Plan a route'} submitLabel={route ? 'Save route' : 'Plan this route'}
      onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}
      summary={
        <div className="space-y-4">
          <Panel pad={false}>
            {p ? <RouteMap key={p.stops.map(stopKey).sort().join()} className="h-[22rem] overflow-hidden rounded-panel" start={p.start} stops={p.stops} path={p.path} comesBack={f.comesBack} />
              : <EmptyState title="The map comes here">Choose a warehouse and at least one shipment.</EmptyState>}
          </Panel>
          {p && <Panel title="This route"><Figures p={p} zone={zone} currency={s.branding.currency} /></Panel>}
        </div>
      }
    >
      <FormSection title="When and from where">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Day" type="date" required min={today} {...bind('day')} />
          <Input label="Leaves at" type="time" required {...bind('time')} />
          <ListSelect label="Starts at" required options={usable.map((x) => ({ id: x.id, label: x.name }))} value={startId} onChange={(id) => set({ startId: id })} />
          <Input label="Minutes at each stop" type="number" min={0} max={240} required {...bind('stopMinutes')} />
        </div>
        {waiting.data && usable.length < starts.length && <p className="text-xs text-muted">{usable.length ? 'Not in the list' : 'No warehouse is on the map yet'}: {starts.filter((x) => !x.onMap).map((x) => x.name).join(', ')}. Set {starts.length - usable.length === 1 ? 'its place' : 'their places'} under Warehouses to start there.</p>}
        <Switch label="Comes back to the start" checked={f.comesBack} onChange={(comesBack) => set({ comesBack })} />
      </FormSection>

      <FormSection title="What goes along" hint="Shipments that haven't left yet. What is due first is on top.">
        {waiting.error && <Notice>{waiting.error}</Notice>}
        {!waiting.data && !waiting.error ? <Skeleton className="h-40 w-full" /> : rows.length === 0 ? (
          <EmptyState title="Nothing is waiting">Shipments appear here once they are made from an order, a transfer or as a delivery on their own.</EmptyState>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1 basis-56"><SearchBox value={search} onChange={setSearch} placeholder="Search name, address or number" /></div>
              <div className="flex items-center gap-2 text-sm text-muted">
                <span className="tabular-nums">{ids.length} chosen</span>
                {ids.length > 0 && <Button size="sm" variant="ghost" onClick={() => pick([])}>Clear</Button>}
                <Button size="sm" variant="secondary" disabled={!shown.some((x) => !ids.includes(x.id))} onClick={() => pick([...new Set([...ids, ...shown.map((x) => x.id)])].slice(0, 40))}>Choose {q ? 'these' : 'all'}</Button>
              </div>
            </div>
            <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-ctl border border-line px-4">
              {shown.map((x) => (
                <li key={x.id} className="py-3">
                  <Checkbox
                    label={x.receiver} checked={ids.includes(x.id)} disabled={ids.length >= 40 && !ids.includes(x.id)}
                    onChange={(e) => pick(e.target.checked ? [...ids, x.id] : ids.filter((i) => i !== x.id))}
                    help={[x.number, x.address, x.dueBy && `by ${day(x.dueBy)}${x.dueBy < today ? ' (late)' : ''}`, x.kg > 0 && `${num(Math.round(x.kg))} kg`, x.lat === null && 'not on the map'].filter(Boolean).join(' · ')}
                  />
                </li>
              ))}
              {shown.length === 0 && <li className="py-6 text-center text-sm text-muted">No shipment matches.</li>}
            </ul>
            {rows.length >= (waiting.data?.most ?? Infinity) && <p className="text-xs text-muted">Showing the first {rows.length}. Pick a branch at the top to see fewer.</p>}
          </>
        )}
      </FormSection>

      <FormSection title="Who drives">
        <div className="grid gap-4 sm:grid-cols-2">
          <SearchSelect label="Driver" required placeholder="Search name, code or phone" empty="No driver is free with a valid licence." value={f.driver} onChange={(driver) => set({ driver })} url={assignable('drivers')} toOption={(d: Driver) => ({ id: d.id, label: d.fullName, note: d.code })} />
          <SearchSelect label="Vehicle" required placeholder="Search registration, make or model" empty="No vehicle is free with all its documents valid." value={f.vehicle} onChange={(vehicle) => set({ vehicle })} url={assignable('vehicles')} toOption={(v: Vehicle) => ({ id: v.id, label: v.registrationNumber, note: [v.type, v.capacity && `${num(v.capacity)} ${v.capacityUnit ?? ''}`.trim()].filter(Boolean).join(' · ') })} />
        </div>
      </FormSection>

      <FormSection title="Order of the stops" hint="Atlas starts with the order that takes the least time. Drag a stop, or use the arrows, when you know better.">
        {plan.error && <Notice>{plan.error}</Notice>}
        {!ready && <p className="text-sm text-muted">Choose a warehouse and shipments first.</p>}
        {ready && !p && !plan.error && <Skeleton className="h-40 w-full" />}
        {p && !plan.error && (
          <div aria-busy={plan.busy} className={`space-y-4 transition-opacity ${plan.busy ? 'opacity-60' : ''}`}>
            <Worth p={p} onBest={() => set({ order: null })} />
            <Warnings p={p} vehicle={f.vehicle?.label} />
            <StopList stops={p.stops} zone={zone} onMove={move} />
            <div className="border-t border-line pt-4 lg:hidden"><Figures p={p} zone={zone} currency={s.branding.currency} /></div>
          </div>
        )}
      </FormSection>
      <FormSection title="Anything else">
        <Textarea label="Note for the driver (optional)" rows={2} maxLength={500} {...bind('note')} />
      </FormSection>
    </FormPage>
  );
}

/** What the order is worth, or what an own order costs. */
function Worth({ p, onBest }: { p: Preview; onBest: () => void }) {
  const { km, minutes } = p.difference;
  if (p.ownOrder) return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-ctl bg-surface-2 p-3 text-sm text-fg">
      <span>{km > 0 || minutes > 0 ? `Your order is ${distance(km)} and ${span(minutes)} away from the quickest one.` : 'Your order is as quick as the best one.'}</span>
      <Button size="sm" variant="secondary" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={onBest}>Best order</Button>
    </div>
  );
  if (km < 0.5 && minutes < 2) return null;
  return <p className="flex items-center gap-2 rounded-ctl bg-brand-soft p-3 text-sm text-fg"><Sparkles aria-hidden className="h-4 w-4 shrink-0 text-brand" />This order saves {distance(km)} and {span(minutes)} compared with going in the order they came in.</p>;
}

function Warnings({ p, vehicle }: { p: Preview; vehicle?: string }) {
  const lost = p.stops.filter((s) => s.lat === null).length;
  return (
    <>
      {p.load.over && <Notice tone="bad" title="Too heavy">{loadText(p.load)} on a vehicle that may carry {num(p.load.capacity!)} {p.load.unit}. Take something off, or choose a bigger vehicle.</Notice>}
      {p.late.length > 0 && <Notice tone="warn">{p.late.length === 1 ? `${p.late[0].number} was promised for ${day(p.late[0].dueBy)}, before this day.` : `${p.late.length} of these were promised for an earlier day: ${p.late.map((l) => l.number).join(', ')}.`}</Notice>}
      {p.otherRoutes.length > 0 && <Notice tone="neutral">{vehicle ?? 'This vehicle'} also has {p.otherRoutes.join(', ')} that day. Leave enough time between them.</Notice>}
      {lost > 0 && <Notice tone="warn">{lost === 1 ? 'One stop isn’t' : `${lost} stops aren’t`} on the map, so {lost === 1 ? 'it comes' : 'they come'} last and {lost === 1 ? 'isn’t' : 'aren’t'} in the times. Pin the address on the order or delivery to include it.</Notice>}
    </>
  );
}

function Figures({ p, zone, currency }: { p: Preview; zone?: string; currency: string }) {
  return (
    <div className="space-y-4">
      <Facts>
        <Fact label="Distance">{distance(p.km)}</Fact>
        <Fact label="Driving">{span(p.minutes)}{p.trafficMinutes > 0 && `, ${span(p.trafficMinutes)} of it traffic`}</Fact>
        <Fact label="With stops">{totalTime(p)}</Fact>
        <Fact label="Back at">{p.backAt && clock(p.backAt, zone)}</Fact>
        {p.costs?.expected && <Fact label="Expected cost">{money(p.costs.expected, currency)}</Fact>}
      </Facts>
      <LoadMeter load={p.load} />
      {p.costs && !p.costs.expected && <p className="text-xs text-muted">No cost yet: Atlas needs at least five trips of this vehicle with costs and a tracked distance.</p>}
      <p className="text-xs text-muted">{SOURCE[p.source]}</p>
    </div>
  );
}

export function LoadMeter({ load }: { load: FullRoute['load'] }) {
  return (
    <div>
      {load.capacity ? <Meter label="Load" value={Math.min(load.load, load.capacity)} of={load.capacity} text={`${loadText(load)} of ${num(load.capacity)} ${load.unit}`} /> : load.load > 0 && <p className="text-sm text-fg">Load: {loadText(load)}</p>}
      {load.over && <p className="mt-1 text-xs font-medium text-bad">More than this vehicle may carry.</p>}
      {load.unknown > 0 && <p className="mt-1 text-xs text-muted">{load.unknown} {load.unknown === 1 ? 'line has' : 'lines have'} no {load.unit === 'kg' ? 'weight' : 'volume'}, so {load.unknown === 1 ? 'it isn’t' : 'they aren’t'} counted.</p>}
    </div>
  );
}
