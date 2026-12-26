/** Every delivery: cards, chips, search, filters, saved views, sort and paging. A row opens the delivery. */
'use client';
import { AlarmClock, CheckCircle2, Plus, Route, Truck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ExportButton } from '@/components/exports/export-button';
import { ClientLink, RiderLink } from '@/components/record-links';
import { useCanCreateDeliveries } from '@/components/shipments/delivery-form';
import { statusWords, isLate, period, Shipment, STATUSES } from '@/components/shipments/types';
import {
  ActiveFilters, Avatar, Badge, Button, ChoiceChips, DATE_PRESETS, DataTable, EmptyState, FilterButton, FilterDrawer, FilterSection, Input, MultiChips, Notice, PageHeader, Pager, Panel,
  presetLabel, presetRange, QuickFilters, SavedViews, SearchBox, SearchSelect, SortMenu, StatCard, StatStrip, Toolbar, useSummary, useUrlFilters,
} from '@/components/ui';
import { addressLine } from '@/lib/format';
import { useList, useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';

type Summary = { byStatus: Record<string, number>; total: number; late: number };
const OPEN = 'assigned,ready,dispatched,in_transit,delivery_failed';
const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'delivery', label: 'Delivery due soonest' },
  { value: 'number', label: 'Delivery number' },
];

export default function ShipmentsPage() {
  const s = useSession();
  const router = useRouter();
  const canCreate = useCanCreateDeliveries();
  // The dashboard links here with ?from=&to= (kept as a custom date range).
  const F = useUrlFilters({ q: '', chip: '', statuses: '', driverId: '', vehicleId: '', carrier: '', when: '', from: '', to: '', sort: 'newest', limit: '20' }, 'shipments');
  const v = F.values;
  const when = v.when || (v.from || v.to ? 'custom' : '');
  const dates = presetRange(when, v.from, v.to);
  const [panel, setPanel] = useState(false);
  const statuses = v.chip === 'open' ? OPEN : v.chip && v.chip !== 'late' ? v.chip : v.statuses;

  // On the road is two statuses in the API.
  const asked = statuses.split(',').flatMap((k) => (k === 'dispatched' ? [k, 'in_transit'] : [k])).filter((k, i, all) => all.indexOf(k) === i).join(',');
  const filters = { q: v.q, statuses: asked, late: v.chip === 'late' ? 'true' : '', driverId: v.driverId, vehicleId: v.vehicleId, carrier: v.carrier, from: dates.from, to: dates.to, sort: v.sort, branchId: s.branchId };
  const list = useList<Shipment>('/shipments', filters, Number(v.limit) || 20);
  const summary = useSummary<Summary>('/shipments/summary', s.branchId, list.rows);

  const seesDrivers = s.can('drivers.view');
  const seesVehicles = s.can('vehicles.view');
  const rows = list.rows ?? [];
  const clients = useRecords<{ id: string; name: string }>('/partners', s.can('partners.view') ? rows.map((x) => x.customerPartnerId) : []);
  const drivers = useRecords<{ id: string; fullName: string }>('/drivers', seesDrivers ? [...rows.map((x) => x.driverId), v.driverId] : []);
  const vehicles = useRecords<{ id: string; registrationNumber: string }>('/vehicles', seesVehicles && v.vehicleId ? [v.vehicleId] : []);
  const branch = s.branches.find((b) => b.id === s.branchId);
  const n = (k: string) => summary?.byStatus[k] ?? 0;
  const open = summary ? OPEN.split(',').reduce((t, k) => t + n(k), 0) : null;
  const onRoad = summary ? n('dispatched') + n('in_transit') : null;

  const tags = [
    ...(v.statuses && !v.chip ? [{ key: 'st', label: `Status: ${v.statuses.split(',').map(statusWords).join(', ')}`, onRemove: () => F.set({ statuses: '' }) }] : []),
    ...(v.carrier ? [{ key: 'carrier', label: v.carrier === 'internal' ? 'Our riders' : 'Somebody else', onRemove: () => F.set({ carrier: '' }) }] : []),
    ...(v.driverId ? [{ key: 'driver', label: `Rider: ${drivers[v.driverId]?.fullName ?? '…'}`, onRemove: () => F.set({ driverId: '' }) }] : []),
    ...(v.vehicleId ? [{ key: 'vehicle', label: `Vehicle: ${vehicles[v.vehicleId]?.registrationNumber ?? '…'}`, onRemove: () => F.set({ vehicleId: '' }) }] : []),
    ...(when ? [{ key: 'when', label: `Created: ${presetLabel(when, v.from, v.to)}`, onRemove: () => F.set({ when: '', from: '', to: '' }) }] : []),
  ];
  const filtered = !!(v.q || v.chip || tags.length);

  return (
    <div>
      <PageHeader title="All deliveries" subtitle={branch ? `Deliveries of ${branch.name}` : 'Every delivery, old and new'} actions={<><ExportButton list="shipments" filters={filters} count={list.total} />{canCreate && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/today/new')}>New delivery</Button>}</>} />

      <StatStrip>
        <StatCard label="Open" value={open ?? '—'} hint="Not delivered yet" icon={<Route />} />
        <StatCard label="On the road" value={onRoad ?? '—'} hint="Dispatched or in transit" icon={<Truck />} />
        <StatCard label="Late" value={summary?.late ?? '—'} hint="Past the delivery window" icon={<AlarmClock />} tone={summary?.late ? 'bad' : undefined} />
        <StatCard label="Delivered" value={summary ? n('delivered') : '—'} hint="All time" icon={<CheckCircle2 />} />
      </StatStrip>

      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search delivery number or receiver" />}>
          <FilterButton count={tags.length} onClick={() => setPanel(true)} />
          <SortMenu value={v.sort} onChange={(sort) => F.set({ sort })} options={SORTS} />
          <SavedViews list="shipments" values={v} onPick={(vals) => F.set({ ...F.defaults, ...vals })} />
        </Toolbar>
        <QuickFilters
          value={v.chip}
          onChange={(chip) => F.set({ chip, statuses: '' })}
          items={[
            { value: '', label: 'All', count: summary?.total },
            { value: 'open', label: 'Open', count: open },
            { value: 'late', label: 'Late', count: summary?.late, tone: 'bad' },
            { value: 'draft', label: 'Waiting', count: summary && n('draft') },
            { value: 'ready', label: 'Ready to go', count: summary && n('ready') },
            { value: 'dispatched', label: 'On the road', count: onRoad, tone: 'info' },
            { value: 'delivery_failed', label: 'Not delivered', count: summary && n('delivery_failed'), tone: 'warn' },
            { value: 'delivered', label: 'Delivered', count: summary && n('delivered') },
          ]}
        />
        <ActiveFilters items={tags} onClear={() => F.reset(['sort', 'limit'])} />
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(x) => x.id}
          rowHref={(x) => `/shipments/${x.id}`}
          columns={[
            { key: 'number', header: 'Delivery', cell: (x) => <><span className="font-medium">{x.number}</span>{x.customerPartnerId && clients[x.customerPartnerId] && <span className="block text-xs text-muted">for <ClientLink id={x.customerPartnerId}>{clients[x.customerPartnerId]!.name}</ClientLink></span>}</> },
            { key: 'to', header: 'Going to', cell: (x) => <>{x.receiverName ?? '—'}<span className="block max-w-56 truncate text-xs text-muted">{x.destinationAddress && addressLine(x.destinationAddress)}</span></> },
            { key: 'by', header: 'Carried by', cell: (x) => {
              const name = x.truckDriver ?? x.providerName ?? (x.driverId ? drivers[x.driverId]?.fullName : null);
              return name ? <span className="flex items-center gap-2"><Avatar name={name} size="sm" /><RiderLink id={x.driverId}>{name}</RiderLink></span> : <span className="text-muted">Not assigned</span>;
            } },
            { key: 'expected', header: 'Expected delivery', cell: (x) => period(x) },
            { key: 'status', header: 'Status', cell: (x) => <span className="flex flex-wrap gap-1.5"><Badge status={x.status}>{statusWords(x.status)}</Badge>{(isLate(x) || x.onTime === false) && <Badge status="late">Late</Badge>}</span> },
          ]}
          empty={
            filtered ? (
              <EmptyState title={v.chip === 'late' ? 'Nothing is late' : 'No deliveries match'} action={<Button variant="secondary" onClick={() => F.reset(['sort', 'limit'])}>Clear filters</Button>}>{v.chip === 'late' ? 'Open deliveries past their delivery window show here.' : 'Try another search or fewer filters.'}</EmptyState>
            ) : (
              <EmptyState icon={<Truck />} title={branch ? `No deliveries from ${branch.name}` : 'No deliveries yet'}>{canCreate ? 'Add the first one: who it is for, where it goes, what it is.' : 'Deliveries appear here once someone creates them.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>

      <FilterDrawer open={panel} onClose={() => setPanel(false)} eyebrow="Deliveries" values={{ ...v, when }} defaults={F.defaults} onApply={(d) => F.set({ ...d, chip: d.statuses ? '' : v.chip })}>
        {(d, set) => (
          <>
            <FilterSection title="Status" hint="Pick one or more.">
              <MultiChips label="Status" value={d.statuses} onChange={(statuses) => set({ statuses })} items={STATUSES.filter((k) => k !== 'in_transit').map((k) => ({ value: k, label: statusWords(k) }))} />
            </FilterSection>
            <FilterSection title="Carried by" hint="Who takes it.">
              <ChoiceChips label="Carrier" value={d.carrier} onChange={(carrier) => set({ carrier })} items={[{ value: '', label: 'Anyone' }, { value: 'internal', label: 'Our riders' }, { value: 'external', label: 'Somebody else' }]} />
              {seesDrivers && <SearchSelect label="Rider" none="Any rider" placeholder="Search riders" url={(q) => `/drivers?q=${q}`} toOption={(x: { id: string; fullName: string; code: string }) => ({ id: x.id, label: x.fullName, note: x.code })} value={d.driverId ? { id: d.driverId, label: drivers[d.driverId]?.fullName ?? '…' } : null} onChange={(o) => set({ driverId: o?.id ?? '' })} />}
              {seesVehicles && <SearchSelect label="Vehicle" none="Any vehicle" placeholder="Search vehicles" url={(q) => `/vehicles?q=${q}`} toOption={(x: { id: string; registrationNumber: string; code: string }) => ({ id: x.id, label: x.registrationNumber, note: x.code })} value={d.vehicleId ? { id: d.vehicleId, label: vehicles[d.vehicleId]?.registrationNumber ?? '…' } : null} onChange={(o) => set({ vehicleId: o?.id ?? '' })} />}
            </FilterSection>
            <FilterSection title="Created">
              <ChoiceChips label="Created" value={d.when} onChange={(w) => set({ when: w })} items={DATE_PRESETS} />
              {d.when === 'custom' && (
                <>
                  <Input type="date" label="From" value={d.from} max={d.to || undefined} onChange={(e) => set({ from: e.target.value })} />
                  <Input type="date" label="To" value={d.to} min={d.from || undefined} onChange={(e) => set({ to: e.target.value })} />
                </>
              )}
            </FilterSection>
          </>
        )}
      </FilterDrawer>
    </div>
  );
}
