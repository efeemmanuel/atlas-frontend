/** Planning a trip, or changing one that hasn't left. */
'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Fact, Facts, FormPage, FormSection, Input, ListSelect, Notice, Option, Panel, SearchSelect, Skeleton, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { exactMoney, fromLocalInput, toLocalInput, when, words } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { BusRoute, FullTrip, long, useBusRights, way } from './types';

type BusOption = Option & { driver?: Option | null };
interface AVehicle { id: string; registrationNumber: string; type: string; assigned?: { id: string; name: string } | null }
const toBus = (v: AVehicle): BusOption => ({ id: v.id, label: v.registrationNumber, note: v.assigned ? `${words(v.type)} · with ${v.assigned.name}` : words(v.type), driver: v.assigned ? { id: v.assigned.id, label: v.assigned.name } : null });

export function TripForm({ id, onClose, onSaved }: { id?: string; onClose: () => void; onSaved: (id: string) => void }) {
  const routes = useGet<{ data: BusRoute[] }>('/bus-routes');
  const trip = useGet<FullTrip>(id ? `/bus-trips/${id}` : null);
  const error = routes.error || trip.error;
  if (error) return <Notice>{error}</Notice>;
  if (!routes.data || (id && !trip.data)) return <Panel><Skeleton className="h-80 w-full" /></Panel>;
  return <Fields routes={routes.data.data.filter((r) => r.active)} trip={trip.data} onClose={onClose} onSaved={onSaved} />;
}

function Fields({ routes, trip: t, onClose, onSaved }: { routes: BusRoute[]; trip?: FullTrip; onClose: () => void; onSaved: (id: string) => void }) {
  const s = useSession();
  const toast = useToast();
  const may = useBusRights();
  const tz = s.branding.timezone, cur = s.branding.currency;
  const { busy, error, run } = useSave();
  const only = !t && routes.length === 1 ? routes[0] : undefined;
  const { f, set, bind, dirty } = useForm({
    route: t?.lineId ?? only?.id ?? '', at: t ? toLocalInput(t.departsAt, tz) : '', seats: String(t?.seats ?? only?.lastSeats ?? ''), fare: String((t ?? only)?.fare ?? ''), days: '0', note: t?.note ?? '',
    bus: (t?.vehicle ? { id: t.vehicle.id, label: t.vehicle.registration } : null) as BusOption | null, driver: (t?.driver ? { id: t.driver.id, label: t.driver.name } : null) as Option | null,
  });
  const route = routes.find((r) => r.id === f.route);
  const minutes = t?.minutes ?? route?.minutes;
  const leaves = f.at ? fromLocalInput(f.at, tz) : null;
  const [now] = useState(() => toLocalInput(new Date().toISOString(), tz));
  const choose = (x: string) => {
    const r = routes.find((y) => y.id === x);
    set({ route: x, ...(r && { fare: String(r.fare ?? ''), seats: String(r.lastSeats ?? f.seats) }) });
  };
  const save = () => run(async () => {
    const body = { departsAt: leaves, seats: Number(f.seats), ...(may.prices && f.fare !== '' && { fare: Number(f.fare) }), vehicleId: f.bus?.id ?? null, driverId: f.driver?.id ?? null, note: text(f.note) };
    if (t) {
      await api(`/bus-trips/${t.id}`, { method: 'PATCH', body });
      toast(`${t.number} is changed.`);
      return onSaved(t.id);
    }
    const r = await api<{ id: string; made: number }>('/bus-trips', { method: 'POST', body: { ...body, lineId: f.route, repeatDays: Number(f.days) || 0 } });
    toast(r.made > 1 ? `${r.made} trips are planned.` : 'The trip is planned.');
    onSaved(r.id);
  });
  const full = Number(f.seats) * Number(f.fare);
  const summary = (
    <Panel title="The trip">
      {!(t || route) ? <p className="text-sm text-muted">Choose where it goes.</p> : (
        <Facts>
          <Fact label="From">{(t ?? route)!.from.name}, {(t ?? route)!.from.city}</Fact>
          <Fact label="To">{(t ?? route)!.to.name}, {(t ?? route)!.to.city}</Fact>
          <Fact label="Leaves">{leaves && when(leaves, tz)}</Fact>
          <Fact label="Arrives about">{leaves && minutes && when(new Date(new Date(leaves).getTime() + minutes * 60_000).toISOString(), tz)}</Fact>
          <Fact label="Takes">{minutes && long(minutes)}</Fact>
          <Fact label="With every seat sold">{may.prices && full > 0 && exactMoney(full, cur)}</Fact>
        </Facts>
      )}
    </Panel>
  );
  return (
    <FormPage back={t ? { href: `/trips/${t.id}`, label: t.number } : { href: '/trips', label: 'Trips' }} title={t ? `Change ${t.number}` : 'Plan a trip'} onClose={onClose} onSubmit={save} submitLabel={t ? 'Save' : Number(f.days) > 0 ? `Plan ${Number(f.days) + 1} trips` : 'Plan the trip'} busy={busy} error={error} dirty={dirty} summary={summary}>
      <FormSection title="Where and when">
        {t ? <p className="text-sm text-fg">{way(t)}</p> : routes.length ? (
          <ListSelect label="Bus route" required placeholder="Search terminal" options={routes.map((r) => ({ id: r.id, label: way(r), note: `${r.from.city} to ${r.to.city} · ${long(r.minutes)}` }))} value={f.route} onChange={choose} />
        ) : <Notice tone="info" title="Add a bus route first">Atlas needs to know where your buses go and for how much. <Link href="/trips/fares" className="font-medium underline">Add terminals and fares</Link></Notice>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Leaves on" type="datetime-local" required min={t ? undefined : now} {...bind('at')} />
          {!t && <Input label="Also on the next days" type="number" min={0} max={30} help="0 is only this day. 6 plans the whole week, at the same time." {...bind('days')} />}
        </div>
      </FormSection>
      <FormSection title="Bus and driver" hint={Number(f.days) > 0 ? 'For the first day only. Choose them for the other days on each trip.' : 'You can choose them later, before boarding.'}>
        <div className="grid gap-4 sm:grid-cols-2">
          <SearchSelect<BusOption> label="Bus" none="Not chosen yet" placeholder="Search registration" empty="No free vehicle." value={f.bus} onChange={(bus) => set({ bus, ...(bus?.driver && !f.driver && { driver: bus.driver }) })} url={(q) => `/vehicles?status=active&q=${encodeURIComponent(q)}`} toOption={toBus} />
          <SearchSelect label="Driver" none="Not chosen yet" placeholder="Search name or code" empty="No active driver." value={f.driver} onChange={(driver) => set({ driver })} url={(q) => `/drivers?status=active&q=${encodeURIComponent(q)}`} toOption={(d: { id: string; fullName: string; code: string }) => ({ id: d.id, label: d.fullName, note: d.code })} />
        </div>
      </FormSection>
      <FormSection title="Seats and fare">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Seats for passengers" type="number" required min={1} max={120} placeholder="14" help="Without the driver's seat." {...bind('seats')} />
          {may.prices && <Input label={`Fare (${cur})`} type="number" required min={0} step="0.01" inputMode="decimal" help={t && t.sold ? 'For tickets sold from now on.' : 'Comes from the bus route. Change it for this trip if you like.'} {...bind('fare')} />}
        </div>
        <Textarea label="Note (optional)" rows={2} maxLength={500} placeholder="For your own people: stops, luggage, anything to know" {...bind('note')} />
      </FormSection>
    </FormPage>
  );
}
