/** Drivers: cards, chips, search, filters, saved views, sort and paging. Drivers are records, not logins. */
'use client';
import { BadgeAlert, CircleCheck, Plus, Route, UsersRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ExportButton } from '@/components/exports/export-button';
import { LicenceDate } from '@/components/fleet/driver-detail';
import { DriverForm } from '@/components/fleet/driver-form';
import { Driver, driverState } from '@/components/fleet/types';
import { ImportButton } from '@/components/imports/import-button';
import { Model } from '@/components/three/lazy';
import {
  ActiveFilters, Avatar, Badge, Button, ChoiceChips, DataTable, EmptyState, FilterButton, FilterDrawer, FilterSection, Notice, PageHeader, Pager, Panel, QuickFilters, SavedViews, SearchBox,
  SortMenu, StatCard, StatStrip, Toolbar, useSummary, useUrlFilters,
} from '@/components/ui';
import { words } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';

type Summary = { byStatus: Record<string, number>; total: number; byAvailability: Record<string, number> };
const STATES = ['available', 'on_trip', 'off_duty', 'suspended', 'inactive'];
const LICENCE = [{ value: '', label: 'Any licence date' }, { value: '30', label: 'Expired or within 30 days' }, { value: '90', label: 'Expired or within 90 days' }];

export default function DriversPage() {
  const s = useSession();
  const router = useRouter();
  const F = useUrlFilters({ q: '', chip: '', state: '', licence: '', sort: 'name', limit: '20' }, 'drivers');
  const v = F.values;
  const [panel, setPanel] = useState(false);
  const [adding, setAdding] = useState(false);
  const state = v.chip && v.chip !== 'licence' ? v.chip : v.state;
  const licence = v.chip === 'licence' ? '30' : v.licence;
  const isStatus = state === 'suspended' || state === 'inactive';
  const filters = { q: v.q, status: isStatus ? state : state && 'active', availability: isStatus ? '' : state, licenceExpiringWithinDays: licence, sort: v.sort, branchId: s.branchId };
  const list = useList<Driver>('/drivers', filters, Number(v.limit) || 20);
  const summary = useSummary<Summary>('/drivers/summary', s.branchId, list.rows);
  const a = (k: string) => summary?.byAvailability[k] ?? 0;
  const st = (k: string) => summary?.byStatus[k] ?? 0;

  const branch = s.branches.find((b) => b.id === s.branchId);
  const canAdd = s.can('drivers.manage') && s.branches.some((b) => b.status === 'active');
  const tags = [
    ...(v.state && !v.chip ? [{ key: 'state', label: `Status: ${words(v.state)}`, onRemove: () => F.set({ state: '' }) }] : []),
    ...(v.licence && v.chip !== 'licence' ? [{ key: 'licence', label: `Licence: ${LICENCE.find((x) => x.value === v.licence)?.label}`, onRemove: () => F.set({ licence: '' }) }] : []),
  ];

  return (
    <div>
      <PageHeader title="Drivers" subtitle={branch ? `Drivers of ${branch.name}` : 'The people who take your goods out'} actions={<><ImportButton kind="drivers" /><ExportButton list="drivers" filters={filters} count={list.total} />{canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add driver</Button>}</>} />
      <StatStrip>
        <StatCard label="Active drivers" value={summary ? st('active') : '—'} hint={summary ? `${summary.total} in total` : undefined} icon={<UsersRound />} />
        <StatCard label="Available" value={summary ? a('available') : '—'} hint="Free for a trip" icon={<CircleCheck />} />
        <StatCard label="On a trip" value={summary ? a('on_trip') : '—'} hint="Out with a shipment" icon={<Route />} />
        <StatCard label="Suspended" value={summary ? st('suspended') : '—'} hint="Can't take trips" icon={<BadgeAlert />} tone={st('suspended') ? 'warn' : undefined} />
      </StatStrip>
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search name, code, phone or licence" />}>
          <FilterButton count={tags.length} onClick={() => setPanel(true)} />
          <SortMenu value={v.sort} onChange={(sort) => F.set({ sort })} options={[{ value: 'name', label: 'Name' }, { value: 'newest', label: 'Newest first' }, { value: 'licence', label: 'Licence expiring first' }]} />
          <SavedViews list="drivers" values={v} onPick={(vals) => F.set({ ...F.defaults, ...vals })} />
        </Toolbar>
        <QuickFilters
          value={v.chip}
          onChange={(chip) => F.set({ chip, state: '', licence: '' })}
          items={[
            { value: '', label: 'All', count: summary?.total },
            { value: 'available', label: 'Available', count: summary && a('available') },
            { value: 'on_trip', label: 'On a trip', count: summary && a('on_trip'), tone: 'info' },
            { value: 'off_duty', label: 'Off duty', count: summary && a('off_duty') },
            { value: 'suspended', label: 'Suspended', count: summary && st('suspended'), tone: 'warn' },
            { value: 'licence', label: 'Licence due in 30 days', tone: 'bad' },
          ]}
        />
        <ActiveFilters items={tags} onClear={() => F.reset(['sort', 'limit'])} />
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(d) => d.id}
          rowHref={(d) => `/drivers/${d.id}`}
          columns={[
            { key: 'name', header: 'Driver', cell: (d) => <span className="flex items-center gap-3"><Avatar name={d.fullName} /><span><span className="font-medium">{d.fullName}</span><span className="block text-xs text-muted">{d.code}</span></span></span> },
            { key: 'phone', header: 'Phone', cell: (d) => d.phone },
            ...(s.branches.length > 1 ? [{ key: 'branch', header: 'Branch', cell: (d: Driver) => s.branches.find((b) => b.id === d.branchId)?.name ?? '—' }] : []),
            { key: 'licence', header: 'Licence expires', cell: (d) => <LicenceDate date={d.licenceExpiresAt} /> },
            { key: 'status', header: 'Status', cell: (d) => <Badge status={driverState(d)}>{words(driverState(d))}</Badge> },
          ]}
          empty={
            v.q || state || licence ? (
              <EmptyState title="No drivers match" action={<Button variant="secondary" onClick={() => F.reset(['sort', 'limit'])}>Clear filters</Button>}>Try another search or fewer filters.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="truck" show3d={s.branding.show3d} motion={s.motion} size={120} />} title={branch ? `No drivers in ${branch.name}` : 'No drivers yet'}>{canAdd ? 'Add your first driver to send out shipments.' : 'Drivers appear here once someone adds them.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>
      <FilterDrawer open={panel} onClose={() => setPanel(false)} eyebrow="Drivers" values={v} defaults={F.defaults} onApply={(d) => F.set({ ...d, chip: d.state || d.licence ? '' : v.chip })}>
        {(d, set) => (
          <>
            <FilterSection title="Status">
              <ChoiceChips label="Status" value={d.state} onChange={(state) => set({ state })} items={[{ value: '', label: 'Any status' }, ...STATES.map((k) => ({ value: k, label: words(k) }))]} />
            </FilterSection>
            <FilterSection title="Licence" hint="Drivers whose licence has expired or soon will.">
              <ChoiceChips label="Licence" value={d.licence} onChange={(licence) => set({ licence })} items={LICENCE} />
            </FilterSection>
          </>
        )}
      </FilterDrawer>
      {adding && <DriverForm driver={null} onClose={() => setAdding(false)} onSaved={(id) => { setAdding(false); router.push(`/drivers/${id}`); }} />}
    </div>
  );
}
