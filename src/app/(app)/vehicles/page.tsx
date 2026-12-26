/** Vehicles: cards, chips (incl. what is due soon), search, filters, saved views, sort and paging. */
'use client';
import { CircleCheck, Plus, Route, Truck, Wrench } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ExportButton } from '@/components/exports/export-button';
import { DueTab } from '@/components/fleet/due';
import { makeAndModel, Vehicle, VEHICLE_TYPES, vehicleState } from '@/components/fleet/types';
import { OutWith } from '@/components/fleet/out-now';
import { VehicleForm } from '@/components/fleet/vehicle-form';
import { VehicleTabs } from '@/components/hires/panels';
import { ImportButton } from '@/components/imports/import-button';
import { VEHICLE_ICON } from '@/components/map/icons';
import { Model } from '@/components/three/lazy';
import {
  ActiveFilters, Badge, Button, ChoiceChips, DataTable, EmptyState, FilterButton, FilterDrawer, FilterSection, Notice, PageHeader, Pager, Panel, QuickFilters, SavedViews, SearchBox,
  SortMenu, StatCard, StatStrip, Toolbar, useSummary, useUrlFilters,
} from '@/components/ui';
import { num, words } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';

type Summary = { byStatus: Record<string, number>; total: number; byAvailability: Record<string, number>; byType: Record<string, number> };
const STATES = ['available', 'on_trip', 'unavailable', 'in_maintenance', 'retired'];

export default function VehiclesPage() {
  const s = useSession();
  const router = useRouter();
  const F = useUrlFilters({ q: '', chip: '', type: '', state: '', sort: 'registration', limit: '20' }, 'vehicles');
  const v = F.values;
  const [panel, setPanel] = useState(false);
  const [adding, setAdding] = useState(useSearchParams().get('open') === 'new');
  const state = v.chip && v.chip !== 'due' ? v.chip : v.state;
  // "In maintenance" and "Retired" are statuses; the others only mean something for active vehicles.
  const isStatus = state === 'in_maintenance' || state === 'retired';
  const filters = { q: v.q, type: v.type, status: isStatus ? state : state && 'active', availability: isStatus ? '' : state, sort: v.sort, branchId: s.branchId };
  const list = useList<Vehicle>('/vehicles', filters, Number(v.limit) || 20);
  const summary = useSummary<Summary>('/vehicles/summary', s.branchId, list.rows);
  const a = (k: string) => summary?.byAvailability[k] ?? 0;
  const st = (k: string) => summary?.byStatus[k] ?? 0;

  const branch = s.branches.find((b) => b.id === s.branchId);
  const canAdd = s.can('vehicles.manage') && s.branches.some((b) => b.status === 'active');
  const tags = [
    ...(v.type ? [{ key: 'type', label: `Type: ${words(v.type)}`, onRemove: () => F.set({ type: '' }) }] : []),
    ...(v.state && !v.chip ? [{ key: 'state', label: `Status: ${words(v.state)}`, onRemove: () => F.set({ state: '' }) }] : []),
  ];

  return (
    <div>
      <PageHeader title="Vehicles" subtitle={branch ? `Vehicles of ${branch.name}` : 'Every vehicle, who has it and where it stands'} actions={<><ImportButton kind="vehicles" /><ExportButton list="vehicles" filters={filters} count={list.total} />{canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add vehicle</Button>}</>} />
      <VehicleTabs at="vehicles" />
      <StatStrip>
        <StatCard label="In the fleet" value={summary ? summary.total - st('retired') : '—'} hint="Not retired" icon={<Truck />} />
        <StatCard label="Available" value={summary ? a('available') : '—'} hint="Ready for a trip" icon={<CircleCheck />} />
        <StatCard label="On a trip" value={summary ? a('on_trip') : '—'} hint="On the road now" icon={<Route />} />
        <StatCard label="In maintenance" value={summary ? st('in_maintenance') : '—'} hint="Off the road" icon={<Wrench />} tone={st('in_maintenance') ? 'warn' : undefined} />
      </StatStrip>
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={v.chip !== 'due' && <SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search registration, code, make or model" />}>
          {v.chip !== 'due' && (
            <>
              <FilterButton count={tags.length} onClick={() => setPanel(true)} />
              <SortMenu value={v.sort} onChange={(sort) => F.set({ sort })} options={[{ value: 'registration', label: 'Registration' }, { value: 'newest', label: 'Newest first' }, { value: 'odometer', label: 'Highest mileage' }]} />
              <SavedViews list="vehicles" values={v} onPick={(vals) => F.set({ ...F.defaults, ...vals })} />
            </>
          )}
        </Toolbar>
        <QuickFilters
          value={v.chip}
          onChange={(chip) => F.set({ chip, state: '' })}
          items={[
            { value: '', label: 'All', count: summary?.total },
            { value: 'available', label: 'Available', count: summary && a('available') },
            { value: 'on_trip', label: 'On a trip', count: summary && a('on_trip'), tone: 'info' },
            { value: 'unavailable', label: 'Unavailable', count: summary && a('unavailable') },
            { value: 'in_maintenance', label: 'In maintenance', count: summary && st('in_maintenance'), tone: 'warn' },
            { value: 'retired', label: 'Retired', count: summary && st('retired') },
            { value: 'due', label: 'Services & documents due' },
          ]}
        />
        {v.chip === 'due' ? (
          <div className="border-t border-line"><DueTab key={s.branchId} /></div>
        ) : (
          <>
            <ActiveFilters items={tags} onClear={() => F.reset(['sort', 'limit'])} />
            <DataTable
              rows={list.rows}
              loading={list.loading}
              rowKey={(x) => x.id}
              rowHref={(x) => `/vehicles/${x.id}`}
              columns={[
                { key: 'reg', header: 'Vehicle', cell: (x) => <span className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-ctl bg-brand-soft text-fg"><TypeIcon type={x.type} /></span><span><span className="font-medium">{x.registrationNumber}</span><span className="block text-xs text-muted">{x.code}</span></span></span> },
                { key: 'type', header: 'Type', cell: (x) => <>{words(x.type)}{makeAndModel(x) && <span className="block text-xs text-muted">{makeAndModel(x)}</span>}</> },
                ...(s.branches.length > 1 ? [{ key: 'branch', header: 'Branch', cell: (x: Vehicle) => s.branches.find((b) => b.id === x.branchId)?.name ?? '—' }] : []),
                ...(s.can('drivers.view') ? [{ key: 'assigned', header: 'Assigned to', keep: true, about: 'The driver or client who has this vehicle from day to day.', cell: (x: Vehicle) => <>{x.assigned?.name ?? x.given?.name ?? <span className="text-muted">Nobody</span>}{x.given && <span className="block text-xs text-muted">{x.given.to === 'driver' ? 'Pays for it' : x.assigned ? `For ${x.given.name}` : 'Client'}</span>}</> }] : []),
                ...((s.moduleOn('shipments') || s.moduleOn('passengers')) && (s.can('drivers.view') || s.can('shipments.view')) ? [{ key: 'now', header: 'Out now', keep: true, about: 'Who has it on the road right now, and what for.', cell: (x: Vehicle) => <OutWith now={x.now} show="driver" /> }] : []),
                { key: 'capacity', header: 'Capacity', align: 'right', cell: (x) => (x.capacity == null ? '—' : `${num(x.capacity)} ${x.capacityUnit ?? ''}`) },
                { key: 'odometer', header: 'Odometer', align: 'right', cell: (x) => <span className="tabular-nums">{num(x.odometerKm)} km</span> },
                { key: 'status', header: 'Status', cell: (x) => <Badge status={vehicleState(x)}>{words(vehicleState(x))}</Badge> },
              ]}
              empty={
                v.q || state || v.type ? (
                  <EmptyState title="No vehicles match" action={<Button variant="secondary" onClick={() => F.reset(['sort', 'limit'])}>Clear filters</Button>}>Try another search or fewer filters.</EmptyState>
                ) : (
                  <EmptyState art={<Model kind="van" show3d={s.branding.show3d} motion={s.motion} size={120} />} title={branch ? `No vehicles in ${branch.name}` : 'No vehicles yet'}>{canAdd ? 'Add your first vehicle, then its documents, so it can take trips.' : 'Vehicles appear here once someone adds them.'}</EmptyState>
                )
              }
            />
            <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
          </>
        )}
      </Panel>
      <FilterDrawer open={panel} onClose={() => setPanel(false)} eyebrow="Vehicles" values={v} defaults={F.defaults} onApply={(d) => F.set({ ...d, chip: d.state ? '' : v.chip })}>
        {(d, set) => (
          <>
            <FilterSection title="Type">
              <ChoiceChips label="Type" value={d.type} onChange={(type) => set({ type })} items={[{ value: '', label: 'Any type' }, ...VEHICLE_TYPES.map((k) => ({ value: k, label: `${words(k)}${summary?.byType[k] ? ` · ${summary.byType[k]}` : ''}` }))]} />
            </FilterSection>
            <FilterSection title="Status">
              <ChoiceChips label="Status" value={d.state} onChange={(state) => set({ state })} items={[{ value: '', label: 'Any status' }, ...STATES.map((k) => ({ value: k, label: words(k) }))]} />
            </FilterSection>
          </>
        )}
      </FilterDrawer>
      {adding && canAdd && <VehicleForm vehicle={null} onClose={() => setAdding(false)} onSaved={(id) => { setAdding(false); router.push(`/vehicles/${id}`); }} />}
    </div>
  );
}

function TypeIcon({ type }: { type: string }) {
  const Icon = VEHICLE_ICON[type] ?? Truck;
  return <Icon className="h-4 w-4" />;
}
