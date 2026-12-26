/** The day's deliveries: receiver, rider, vehicle, items, address and next step in one place. */
'use client';
import { AlertTriangle, CalendarCheck, ChevronLeft, ChevronRight, CircleCheckBig, ClipboardPaste, Clock, MessageCircle, Package, Plus, Route, Truck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { TodayTabs } from '@/components/cash/panels';
import { useLive, withQuery } from '@/components/command/data';
import { VEHICLE_ICON } from '@/components/map/icons';
import { ClientLink, RiderLink, VehicleLink } from '@/components/record-links';
import { useCanCreateDeliveries } from '@/components/shipments/delivery-form';
import { NextStepDialog, useNextStep } from '@/components/shipments/next-step';
import { LABELS } from '@/components/shipments/shipment-actions';
import { ANSWER_SHORT, statusWords, Delivery, itemsText } from '@/components/shipments/types';
import { Avatar, Badge, Button, DataTable, EmptyState, Input, Meter, Notice, PageHeader, Panel, QuickFilters, SearchBox, Segmented, Skeleton, StatCard, StatStrip, TextLink, Toolbar, useUrlFilters } from '@/components/ui';
import { addressLine, clock, day, exactMoney, todayIn } from '@/lib/format';
import { useSession } from '@/lib/session';

interface Day { counts: Record<'all' | 'waiting' | 'on_road' | 'delivered' | 'late' | 'failed' | 'unassigned' | 'untold', number>; proofRequired: boolean; data: Delivery[] }
const shift = (d: string, by: number) => new Date(Date.parse(`${d}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);
const goingTo = (d: Delivery) => (d.destinationAddress && addressLine(d.destinationAddress)) || '—';

export default function TodayPage() {
  const s = useSession();
  const router = useRouter();
  const zone = s.branding.timezone;
  const today = todayIn(zone);
  const F = useUrlFilters({ q: '', show: 'all', day: '', view: 'list' });
  const v = F.values;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(v.day) ? v.day : today;
  const isToday = date === today;
  const [version, setVersion] = useState(0);
  const { data, error, loading } = useLive<Day>(withQuery('/deliveries', { day: isToday ? '' : date, q: v.q, show: v.show === 'all' ? '' : v.show, branchId: s.branchId }), 30, version);
  const n = data?.counts;
  const next = useNextStep(data?.proofRequired);
  const canCreate = useCanCreateDeliveries();
  const go = (d: string) => F.set({ day: d === today ? '' : d });

  const step = (d: Delivery) => {
    const action = next.stepOf(d);
    // Inside a row that is itself a link: only the button must react.
    return action && <Button size="sm" variant="secondary" aria-label={`${LABELS[action]}: ${d.number}`} onClick={(e) => { e.stopPropagation(); e.preventDefault(); next.take(d, action); }}>{LABELS[action]}</Button>;
  };
  const empty = v.q || v.show !== 'all' ? (
    <EmptyState title="No deliveries match" action={<Button variant="secondary" onClick={() => F.set({ q: '', show: 'all' })}>Clear filters</Button>}>Try another search or filter.</EmptyState>
  ) : (
    <EmptyState icon={<Truck />} title={isToday ? 'Nothing to deliver today' : `Nothing on ${day(date)}`}>{canCreate ? 'Add a delivery: who it is for, where it goes and who carries it.' : 'Deliveries show here on the day they are due.'}</EmptyState>
  );

  return (
    <div>
      <PageHeader title={isToday ? 'Today' : day(date)} subtitle={isToday ? `${day(today)}: every delivery, who carries it and where it stands` : 'Every delivery of that day'} actions={<>
        {s.can('shipments.dispatch') && isToday && <Button variant="secondary" icon={<Route className="h-4 w-4" />} onClick={() => router.push('/routes/new')}>Plan a route</Button>}
        {s.can('shipments.dispatch') && (s.branding.tellReceivers || (s.can('private.prices') && s.can('private.contacts'))) && isToday && !!n?.untold && <Button variant="secondary" icon={<MessageCircle className="h-4 w-4" />} onClick={() => router.push('/today/tell')}>{s.branding.tellReceivers ? 'Tell receivers' : 'Tell the client'} ({n.untold})</Button>}
        {canCreate && <Button variant="secondary" icon={<ClipboardPaste className="h-4 w-4" />} onClick={() => router.push('/today/paste')}>From a message</Button>}
        {canCreate && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/today/new')}>New delivery</Button>}
      </>} />
      <TodayTabs at="deliveries" />
      <StatStrip>
        <StatCard label="Waiting" value={n?.waiting ?? '—'} hint={n?.unassigned ? `${n.unassigned} without a rider` : 'Not left yet'} icon={<Package />} tone={n?.unassigned ? 'warn' : undefined} />
        <StatCard label="On the road" value={n?.on_road ?? '—'} hint="Right now" icon={<Truck />} />
        <StatCard label="Delivered" value={n?.delivered ?? '—'} hint={n ? `Of ${n.all}` : undefined} icon={<CircleCheckBig />} />
        {n?.failed ? <StatCard label="Failed" value={n.failed} hint="Try again or return" icon={<AlertTriangle />} tone="bad" /> : <StatCard label="Late" value={n?.late ?? '—'} hint="From earlier days" icon={<Clock />} tone={n?.late ? 'warn' : undefined} />}
      </StatStrip>
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search name, rider, address or number" />}>
          <div className="flex items-center gap-1">
            <Button size="icon" variant="ghost" aria-label="Day before" icon={<ChevronLeft className="h-4 w-4" />} onClick={() => go(shift(date, -1))} />
            <Input aria-label="Day" type="date" value={date} onChange={(e) => e.target.value && go(e.target.value)} />
            <Button size="icon" variant="ghost" aria-label="Day after" icon={<ChevronRight className="h-4 w-4" />} onClick={() => go(shift(date, 1))} />
            {!isToday && <Button size="sm" variant="ghost" icon={<CalendarCheck className="h-3.5 w-3.5" />} onClick={() => go(today)}>Today</Button>}
          </div>
          <Segmented label="Show as" value={v.view as 'list' | 'driver'} onChange={(view) => F.set({ view })} items={[{ value: 'list', label: 'List' }, { value: 'driver', label: 'By rider' }]} />
        </Toolbar>
        <QuickFilters value={v.show} onChange={(show) => F.set({ show })} items={[
          { value: 'all', label: 'All', count: n?.all }, { value: 'waiting', label: 'Waiting', count: n?.waiting }, { value: 'on_road', label: 'On the road', count: n?.on_road, tone: 'info' },
          { value: 'late', label: 'Late', count: n?.late, tone: 'warn' }, { value: 'failed', label: 'Failed', count: n?.failed, tone: 'bad' }, { value: 'delivered', label: 'Delivered', count: n?.delivered },
        ]} />
        {v.view === 'driver' ? (
          <ByDriver rows={data?.data} loading={loading} empty={empty} step={step} zone={zone} />
        ) : (
          <DataTable
            rows={data?.data}
            loading={loading}
            rowKey={(d) => d.id}
            rowHref={(d) => `/shipments/${d.id}`}
            columns={[
              { key: 'to', header: 'Deliver to', cell: (d) => <><span className="font-medium">{d.receiver ?? d.number}</span><span className="block max-w-64 truncate text-xs font-normal text-muted">{goingTo(d)}</span><span className="block text-xs font-normal text-muted">{d.number}{d.customer && <> · for <ClientLink id={d.customerId}>{d.customer}</ClientLink></>}</span></> },
              { key: 'items', header: 'Items', cell: (d) => <span className="block max-w-56 truncate" title={itemsText(d.items)}>{itemsText(d.items) || '—'}{!!d.collectAtDoor && <span className="block text-xs text-muted">{d.status === 'delivered' ? 'Was to collect' : 'Collect'} {exactMoney(d.collectAtDoor, s.branding.currency)}</span>}</span> },
              { key: 'by', header: 'Carried by', cell: (d) => <Carrier d={d} /> },
              { key: 'step', header: 'Next', cell: (d) => step(d) || <span className="text-muted">—</span> },
              { key: 'status', header: 'Status', cell: (d) => <Status d={d} zone={zone} /> },
            ]}
            empty={empty}
          />
        )}
        {n && data.data.length < (v.show === 'all' ? n.all : n[v.show as keyof Day['counts']] ?? 0) && <p className="border-t border-line px-5 py-3 text-xs text-muted">Showing the first {data.data.length}. Search or pick a branch to narrow it down.</p>}
      </Panel>
      {next.open && <NextStepDialog {...next.open} onClose={next.close} onDone={() => { next.close(); setVersion((x) => x + 1); }} />}
    </div>
  );
}

function Status({ d, zone, end }: { d: Delivery; zone?: string; end?: boolean }) {
  const at = d.status === 'delivered' && d.deliveredAt ? clock(d.deliveredAt, zone) : d.arrivesAt ? `About ${clock(d.arrivesAt, zone)}${d.stopsBefore ? `, after ${d.stopsBefore} other${d.stopsBefore === 1 ? '' : 's'}` : d.stopsBefore === 0 ? ', next' : ''}` : '';
  const told = d.answer && d.answer !== 'yes' && !['delivered', 'returned'].includes(d.status) ? ANSWER_SHORT[d.answer] : '';
  return (
    <span className={`flex shrink-0 flex-col gap-1 ${end ? 'items-end' : 'items-start max-md:items-end'}`}>
      <span className="flex flex-wrap gap-1.5"><Badge status={d.status}>{statusWords(d.status)}</Badge>{d.late && <Badge status="late">Late</Badge>}</span>
      {at && <span className="text-xs tabular-nums text-muted">{at}</span>}
      {told && <span className="text-xs text-warn">{told}</span>}
    </span>
  );
}

function Carrier({ d }: { d: Delivery }) {
  const name = d.driver ?? d.provider;
  const Icon = VEHICLE_ICON[d.vehicleType ?? 'other'] ?? Truck;
  if (!name) return <span className="text-muted">{d.status === 'draft' ? 'Not assigned' : 'Assigned'}</span>;
  return (
    <span className="flex items-center gap-2">
      <Avatar name={name} size="sm" />
      <span className="min-w-0"><RiderLink id={d.driverId}>{name}</RiderLink>{d.vehicle && <span className="flex items-center gap-1 text-xs text-muted"><Icon aria-hidden className="h-3.5 w-3.5" /><VehicleLink id={d.vehicleId}>{d.vehicle}</VehicleLink></span>}</span>
    </span>
  );
}

/** One card per rider: what they carry today and how far along they are. Deliveries nobody has yet come first. */
function ByDriver({ rows, loading, empty, step, zone }: { rows?: Delivery[]; loading: boolean; empty: React.ReactNode; step: (d: Delivery) => React.ReactNode; zone?: string }) {
  if (loading) return <div className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-48 w-full" />)}</div>;
  if (!rows?.length) return <>{empty}</>;
  const groups = Map.groupBy(rows, (d) => (d.status === 'draft' ? '' : (d.driverId ?? d.driver ?? d.provider ?? 'other')));
  const sorted = [...groups].sort(([a], [b]) => Number(!!a) - Number(!!b));
  return (
    <div className="grid items-start gap-4 p-4 md:grid-cols-2 xl:grid-cols-3">
      {sorted.map(([key, list]) => {
        const done = list.filter((d) => ['delivered', 'returned'].includes(d.status)).length;
        return (
          <section key={key || 'nobody'} aria-label={key ? (list[0].driver ?? list[0].provider ?? 'Assigned') : 'Not assigned'} className="rounded-ctl border border-line bg-surface">
            <header className="space-y-3 border-b border-line p-4 text-sm text-fg">
              {key ? <Carrier d={list[0]} /> : <p className="font-medium">Not assigned<span className="block text-xs font-normal text-muted">Choose who carries {list.length === 1 ? 'it' : 'them'}</span></p>}
              {key && <Meter label="Done" value={done} of={list.length} text={`${done} of ${list.length}`} />}
            </header>
            <ul className="divide-y divide-line/60">
              {list.map((d) => (
                <li key={d.id} className="space-y-2 p-4 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0"><TextLink href={`/shipments/${d.id}`}>{d.receiver ?? d.number}</TextLink><span className="block text-xs text-muted">{goingTo(d)}</span></span>
                    <Status d={d} zone={zone} end />
                  </div>
                  <div className="flex items-center justify-between gap-3"><span className="min-w-0 truncate text-xs text-muted">{itemsText(d.items)}</span>{step(d)}</div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
