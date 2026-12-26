/** Routes: what goes out, who drives and how far along they are. */
'use client';
import { RiderLink, VehicleLink } from '@/components/record-links';
import { CalendarClock, CircleCheckBig, Plus, Route, Sparkles, Truck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { span } from '@/components/command/data';
import { ExportButton } from '@/components/exports/export-button';
import { VEHICLE_ICON } from '@/components/map/icons';
import { ActiveFilters, Avatar, Button, ChoiceChips, DATE_PRESETS, DataTable, EmptyState, FilterButton, FilterDrawer, FilterSection, Input, Meter, Notice, PageHeader, Pager, Panel, presetLabel, presetRange, QuickFilters, SearchBox, StatCard, StatStrip, Toolbar, useUrlFilters } from '@/components/ui';
import { api } from '@/lib/api';
import { clock, day, todayIn } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';
import { distance, RouteBadge, RouteRow, RouteStatus } from './types';

type Counts = Record<RouteStatus, number>;
interface Answer { counts: Counts; data: RouteRow[] }

export function RoutesPage() {
  const s = useSession();
  const router = useRouter();
  const zone = s.branding.timezone, today = todayIn(zone);
  const F = useUrlFilters({ q: '', show: '', when: '', from: '', to: '', limit: '20' });
  const v = F.values;
  const dates = presetRange(v.when, v.from, v.to);
  const [panel, setPanel] = useState(false);
  const branch: Record<string, string> = s.branchId ? { branchId: s.branchId } : {};
  const filters = { search: v.q, status: v.show, from: dates.from, to: dates.to, ...branch };
  const list = useList<RouteRow>('/routes', filters, Number(v.limit) || 20);
  const [now, setNow] = useState<{ today: Answer; all: Counts }>();
  useEffect(() => {
    let current = true;
    const b = s.branchId ? `&branchId=${s.branchId}` : '';
    Promise.all([api<Answer>(`/routes?from=${today}&to=${today}&limit=100${b}`), api<Answer>(`/routes?limit=1${b}`)]).then(([t, a]) => current && setNow({ today: t, all: a.counts }), () => null);
    return () => { current = false; };
  }, [s.branchId, today]);
  const t = now?.today;
  const km = t?.data.filter((r) => r.status !== 'cancelled').reduce((n, r) => n + r.km, 0);
  const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
  const canPlan = s.can('shipments.dispatch');
  const filtered = v.q || v.show || v.when;
  return (
    <div>
      <PageHeader title="Routes" subtitle="Who goes where, in the best order" actions={<>
        <ExportButton list="routes" filters={filters} count={list.total} />
        {canPlan && <Button variant="secondary" icon={<Sparkles className="h-4 w-4" />} onClick={() => router.push('/routes/suggest')}>Suggest routes</Button>}
        {canPlan && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/routes/new')}>Plan a route</Button>}
      </>} />
      <StatStrip>
        <StatCard label="Waiting to leave" value={now?.all.planned ?? '—'} hint={t ? `${t.counts.planned} of them today` : ' '} icon={<CalendarClock />} />
        <StatCard label="On the road" value={now?.all.on_road ?? '—'} hint="Right now" icon={<Truck />} />
        <StatCard label="Done today" value={t?.counts.done ?? '—'} hint={t ? many(t.data.reduce((n, r) => n + r.delivered, 0), 'delivery').replace('deliverys', 'deliveries') : ' '} icon={<CircleCheckBig />} />
        <StatCard label="Kilometres today" value={km === undefined ? '—' : distance(km)} hint="As planned" icon={<Route />} />
      </StatStrip>
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search route, rider, vehicle or receiver" />}><FilterButton count={v.when ? 1 : 0} onClick={() => setPanel(true)} /></Toolbar>
        <QuickFilters value={v.show} onChange={(show) => F.set({ show })} items={[{ value: '', label: 'All' }, { value: 'planned', label: 'Planned', count: now?.all.planned }, { value: 'on_road', label: 'On the road', count: now?.all.on_road, tone: 'info' }, { value: 'done', label: 'Done' }, { value: 'cancelled', label: 'Cancelled' }]} />
        <ActiveFilters items={v.when ? [{ key: 'when', label: presetLabel(v.when, v.from, v.to), onRemove: () => F.set({ when: '', from: '', to: '' }) }] : []} onClear={() => F.set({ when: '', from: '', to: '' })} />
        <DataTable<RouteRow>
          rows={list.loading ? undefined : list.rows} loading={list.loading} rowKey={(r) => r.id} rowHref={(r) => `/routes/${r.id}`}
          columns={[
            { key: 'number', header: 'Route', cell: (r) => <><span className="font-medium">{r.number}</span><span className="block text-xs text-muted">{r.day === today ? 'Today' : day(r.day)}, {clock(r.leavesAt, zone)}</span></> },
            { key: 'who', header: 'Who drives', cell: (r) => <Crew r={r} /> },
            { key: 'stops', header: 'Progress', cell: (r) => !r.shipments ? '—' : <div className="w-32"><Meter label="Delivered" value={r.delivered} of={r.shipments} text={`${r.delivered} of ${r.shipments}`} /></div> },
            { key: 'start', header: 'Starts at', cell: (r) => r.start ?? '—' },
            { key: 'km', header: 'Distance', align: 'right', cell: (r) => <span className="tabular-nums">{distance(r.km)}<span className="block text-xs text-muted">{span(r.minutes)}</span></span> },
            { key: 'status', header: 'Status', cell: (r) => <RouteBadge status={r.status} /> },
          ]}
          empty={filtered ? <EmptyState title="No routes match" action={<Button variant="secondary" onClick={() => F.reset(['limit'])}>Clear filters</Button>}>Try another search or fewer filters.</EmptyState>
            : <EmptyState icon={<Truck />} title="No routes yet" action={canPlan && <Button onClick={() => router.push('/routes/new')}>Plan a route</Button>}>Put many deliveries on one vehicle. Atlas finds the order that takes the least time.</EmptyState>}
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>
      <FilterDrawer open={panel} onClose={() => setPanel(false)} eyebrow="Routes" values={{ when: v.when, from: v.from, to: v.to }} defaults={{ when: '', from: '', to: '' }} onApply={(x) => F.set(x)}>
        {(d, set) => (
          <FilterSection title="Day">
            <ChoiceChips label="Day" value={d.when} onChange={(when) => set({ when })} items={DATE_PRESETS} />
            {d.when === 'custom' && <div className="grid grid-cols-2 gap-3"><Input label="From" type="date" value={d.from} onChange={(e) => set({ from: e.target.value })} /><Input label="To" type="date" value={d.to} onChange={(e) => set({ to: e.target.value })} /></div>}
          </FilterSection>
        )}
      </FilterDrawer>
    </div>
  );
}

function Crew({ r }: { r: RouteRow }) {
  const Icon = VEHICLE_ICON[r.vehicleType ?? 'other'] ?? Truck;
  if (!r.driver && !r.vehicle) return <span className="text-muted">Assigned</span>;
  return (
    <span className="flex items-center gap-2.5">
      <Avatar name={r.driver ?? r.vehicle!} size="sm" />
      <span className="min-w-0">{r.driver ? <RiderLink id={r.driverId}>{r.driver}</RiderLink> : <VehicleLink id={r.vehicleId}>{r.vehicle}</VehicleLink>}{r.driver && r.vehicle && <span className="flex items-center gap-1 text-xs text-muted"><Icon aria-hidden className="h-3.5 w-3.5" /><VehicleLink id={r.vehicleId}>{r.vehicle}</VehicleLink></span>}</span>
    </span>
  );
}
