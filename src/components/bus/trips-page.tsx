/** Trips: which bus leaves when, and how full it is. */
'use client';
import { AlarmClock, Armchair, Bus, Plus, Undo2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ExportButton } from '@/components/exports/export-button';
import { useGet } from '@/components/platform/types';
import { Model } from '@/components/three/lazy';
import { Button, DataTable, EmptyState, ListSelect, Meter, Notice, PageHeader, Pager, Panel, QuickFilters, SearchBox, StatCard, StatStrip, Toolbar, useUrlFilters } from '@/components/ui';
import { clock, exactMoney, num, todayIn } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';
import { TripTabs } from './tabs';
import { BusRoute, dayOf, Trip, TripBadge, TripSummary, useBusRights, way } from './types';

export function TripsPage() {
  const s = useSession();
  const router = useRouter();
  const may = useBusRights();
  const tz = s.branding.timezone, today = todayIn(tz);
  const F = useUrlFilters({ q: '', show: 'coming', route: '', limit: '20' });
  const { q, show, route } = F.values;
  const filters = {
    q, lineId: route, branchId: s.branchId, ...(show === 'coming' && { from: today }), ...(show === 'today' && { from: today, to: today }), ...(['departed', 'arrived', 'cancelled'].includes(show) && { status: show }),
  };
  const list = useList<Trip>('/bus-trips', filters, Number(F.values.limit) || 20);
  const { data: t } = useGet<TripSummary>(`/bus-trips/summary${s.branchId ? `?branchId=${s.branchId}` : ''}`);
  const { data: routes } = useGet<{ data: BusRoute[] }>('/bus-routes');
  const none = routes && !routes.data.length;
  const add = may.plan && (none
    ? <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/trips/fares')}>Add where your buses go</Button>
    : <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/trips/new')}>Plan a trip</Button>);

  return (
    <div>
      <PageHeader title="Trips" subtitle="Which bus leaves when, and how many seats are sold" actions={<><ExportButton list="bus-trips" filters={filters} count={list.total} />{add}</>} />
      <TripTabs at="trips" />
      <StatStrip>
        <StatCard label="Trips today" value={t ? num(t.trips) : '—'} hint={t ? `${t.onTheWay} on the way now` : ' '} icon={<Bus />} />
        <StatCard label="Seats sold today" value={t ? `${num(t.sold)} of ${num(t.seats)}` : '—'} hint={t?.seats ? `${Math.round((t.sold / t.seats) * 100)}% full` : 'No trip today'} icon={<Armchair />} about="Seats sold on every trip that leaves today, of all seats on those buses. Cancelled trips and tickets are left out." />
        <StatCard label="Should have left" value={t ? num(t.late) : '—'} hint={t?.late ? 'Their time has passed' : 'Nothing is late'} icon={<AlarmClock />} tone={t?.late ? 'warn' : undefined} />
        <StatCard label="To pay back" value={t ? num(t.toRefund) : '—'} hint={t?.toRefund ? 'Tickets of cancelled trips' : 'Nobody waits for money'} icon={<Undo2 />} tone={t?.toRefund ? 'bad' : undefined} href={t?.toRefund ? '/trips?show=cancelled' : undefined} />
      </StatStrip>
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={q} onChange={(v) => F.set({ q: v })} placeholder="Search trip, ticket, terminal or passenger" />}>
          {!!routes && routes.data.length > 1 && <div className="w-36 sm:w-56"><ListSelect hideLabel label="Bus route" none="Every bus route" options={routes.data.map((r) => ({ id: r.id, label: way(r) }))} value={route} onChange={(v) => F.set({ route: v })} /></div>}
        </Toolbar>
        <QuickFilters value={show} onChange={(v) => F.set({ show: v })} items={[
          { value: 'coming', label: 'From today' }, { value: 'today', label: 'Today' }, { value: 'departed', label: 'On the way', count: t?.onTheWay }, { value: 'arrived', label: 'Arrived' }, { value: 'cancelled', label: 'Cancelled' }, { value: 'all', label: 'All' },
        ]} />
        <DataTable<Trip>
          rows={list.rows} loading={list.loading} rowKey={(x) => x.id} rowHref={(x) => `/trips/${x.id}`}
          columns={[
            { key: 'way', header: 'Trip', cell: (x) => <><span className="font-medium">{way(x)}</span><span className="block text-xs text-muted">{x.from.city} to {x.to.city} · {x.number}</span></> },
            { key: 'leaves', header: 'Leaves', cell: (x) => <><span className="font-medium tabular-nums">{clock(x.departsAt, tz)}</span><span className="block text-xs text-muted">{dayOf(x.departsAt, tz) === dayOf(new Date().toISOString(), tz) ? 'Today' : dayOf(x.departsAt, tz)}</span></> },
            { key: 'bus', header: 'Bus and driver', keep: true, cell: (x) => <>{x.vehicle?.registration ?? <span className="text-muted">No bus yet</span>}<span className="block text-xs text-muted">{x.driver?.name ?? 'No driver yet'}</span></> },
            { key: 'seats', header: 'Seats', keep: true, cell: (x) => <div className="min-w-28"><Meter label="Sold" value={x.sold} of={x.seats} text={`${x.sold} of ${x.seats}`} /></div> },
            ...(may.prices ? [{ key: 'fare', header: 'Fare', align: 'right' as const, cell: (x: Trip) => <span className="tabular-nums">{exactMoney(x.fare, s.branding.currency)}</span> }] : []),
            { key: 'status', header: 'Status', cell: (x) => <TripBadge trip={x} /> },
          ]}
          empty={q || route || show !== 'coming'
            ? <EmptyState title="No trips here" action={<Button variant="secondary" onClick={() => F.reset(['limit'])}>Show what is coming</Button>}>Nothing matches what you chose.</EmptyState>
            : <EmptyState art={<Model kind="van" show3d={s.branding.show3d} motion={s.motion} size={120} />} title={none ? 'First, where do your buses go?' : 'No trip is planned'} action={add}>{none ? 'Add your terminals and the fare between them. Then plan trips and sell seats.' : 'Plan one, or the same one for many days at once.'}</EmptyState>}
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>
    </div>
  );
}
