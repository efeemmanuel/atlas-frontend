/** Drivers: cards, chips, search, filters, saved views, sort and paging. Drivers are records, not logins. */
'use client';
import { BadgeAlert, CircleCheck, Plus, Route, UsersRound } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ExportButton } from '@/components/exports/export-button';
import { LicenceDate } from '@/components/fleet/driver-detail';
import { DriverForm } from '@/components/fleet/driver-form';
import { OutWith } from '@/components/fleet/out-now';
import { Driver, driverState, EMPLOYMENT, employmentOf } from '@/components/fleet/types';
import { ImportButton } from '@/components/imports/import-button';
import { Model } from '@/components/three/lazy';
import {
  ActiveFilters, Avatar, Badge, Button, ChoiceChips, Input, MultiChips, DataTable, EmptyState, FilterButton, FilterDrawer, FilterSection, Notice, PageHeader, Pager, Panel, QuickFilters, SavedViews, SearchBox,
  SortMenu, StatCard, StatStrip, Toolbar, useSummary, useUrlFilters,
} from '@/components/ui';
import { ago, words } from '@/lib/format';
import { useGet } from '@/components/platform/types';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';

type Summary = { byStatus: Record<string, number>; total: number; byAvailability: Record<string, number> };
const STATES = ['available', 'on_trip', 'off_duty', 'suspended', 'inactive'];
const LICENCE = [{ value: '', label: 'Any licence date' }, { value: '0', label: 'Already expired' }, { value: '30', label: 'Expired or within 30 days' }, { value: '90', label: 'Expired or within 90 days' }, { value: 'custom', label: 'Expires between…' }];
const ADDED = [{ value: '', label: 'Any time' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }, { value: 'custom', label: 'Between…' }];
const ACTIVITY = [{ value: '', label: 'Any' }, { value: 'week', label: 'Drove this week' }, { value: 'month', label: 'Drove in the last 30 days' }, { value: 'idle', label: 'Idle 30 days or more' }, { value: 'never', label: 'Never driven' }];
const TRIPS = [{ value: '', label: 'Any number' }, { value: 'busy', label: '20 or more' }, { value: 'light', label: '3 or fewer' }, { value: 'none', label: 'None' }, { value: 'custom', label: 'Between…' }];
const ON_TIME = [{ value: '', label: 'Any' }, { value: '95', label: 'Below 95%' }, { value: '90', label: 'Below 90%' }, { value: '80', label: 'Below 80%' }];
const FAILED = [{ value: '', label: 'Any' }, { value: '1', label: '1 or more' }, { value: '3', label: '3 or more' }, { value: '5', label: '5 or more' }];
const label = (items: { value: string; label: string }[], v: string) => items.find((x) => x.value === v)?.label ?? v;
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
/** What the drawer keeps in the address, and what each means when empty. */
const MORE = { states: '', branches: '', employment: '', classes: '', licenceFrom: '', licenceTo: '', added: '', addedFrom: '', addedTo: '', activity: '', trips: '', minTrips: '', maxTrips: '', onTime: '', failed: '' };

export default function DriversPage() {
  const s = useSession();
  const router = useRouter();
  const F = useUrlFilters({ q: '', chip: '', state: '', licence: '', ...MORE, sort: 'name', limit: '20' }, 'drivers');
  const classes = useGet<string[]>('/drivers/licence-classes').data ?? [];
  const allBranches = !s.branchId && s.branches.length > 1;
  const v = F.values;
  const [panel, setPanel] = useState(false);
  const [adding, setAdding] = useState(useSearchParams().get('open') === 'new');
  const state = v.chip && v.chip !== 'licence' ? v.chip : v.state;
  const licence = v.chip === 'licence' ? '30' : v.licence;
  const isStatus = state === 'suspended' || state === 'inactive';
  const trips = v.trips === 'busy' ? { minTrips: '20', maxTrips: '' } : v.trips === 'light' ? { minTrips: '', maxTrips: '3' } : v.trips === 'none' ? { minTrips: '', maxTrips: '0' } : v.trips === 'custom' ? { minTrips: v.minTrips, maxTrips: v.maxTrips } : { minTrips: '', maxTrips: '' };
  const filters = {
    q: v.q, status: isStatus ? state : state && 'active', availability: isStatus ? '' : state, sort: v.sort, branchId: s.branchId,
    licenceExpiringWithinDays: licence === 'custom' ? '' : licence, licenceFrom: licence === 'custom' ? v.licenceFrom : '', licenceTo: licence === 'custom' ? v.licenceTo : '',
    states: v.chip ? '' : v.states, branchIds: allBranches ? v.branches : '', employment: v.employment, licenceClasses: v.classes,
    addedFrom: v.added === 'custom' ? v.addedFrom : v.added ? daysAgo(Number(v.added)) : '', addedTo: v.added === 'custom' ? v.addedTo : '',
    activity: v.activity, ...trips, onTimeBelow: v.onTime, minFailed: v.failed,
  };
  const list = useList<Driver>('/drivers', filters, Number(v.limit) || 20);
  const summary = useSummary<Summary>('/drivers/summary', s.branchId, list.rows);
  const a = (k: string) => summary?.byAvailability[k] ?? 0;
  const st = (k: string) => summary?.byStatus[k] ?? 0;

  const branch = s.branches.find((b) => b.id === s.branchId);
  const canAdd = s.can('drivers.manage') && s.branches.some((b) => b.status === 'active');
  const list2 = (csv: string, name: (x: string) => string) => csv.split(',').map(name).join(', ');
  const tag = (key: string, on: boolean, text: string, clear: Partial<typeof v>) => (on ? [{ key, label: text, onRemove: () => F.set(clear) }] : []);
  const tags = [
    ...tag('state', !!v.state && !v.chip, `Status: ${words(v.state)}`, { state: '' }),
    ...tag('states', !!v.states && !v.chip, `Status: ${list2(v.states, words)}`, { states: '' }),
    ...tag('branches', allBranches && !!v.branches, `Branch: ${list2(v.branches, (id) => s.branches.find((b) => b.id === id)?.name ?? '…')}`, { branches: '' }),
    ...tag('employment', !!v.employment, `Works as: ${list2(v.employment, (x) => label(EMPLOYMENT, x))}`, { employment: '' }),
    ...tag('classes', !!v.classes, `Licence class: ${v.classes.replaceAll(',', ', ')}`, { classes: '' }),
    ...tag('licence', !!v.licence && v.chip !== 'licence', v.licence === 'custom' ? `Licence expires ${v.licenceFrom || '…'} to ${v.licenceTo || '…'}` : `Licence: ${label(LICENCE, v.licence)}`, { licence: '', licenceFrom: '', licenceTo: '' }),
    ...tag('added', !!v.added, v.added === 'custom' ? `Added ${v.addedFrom || '…'} to ${v.addedTo || '…'}` : `Added: ${label(ADDED, v.added)}`, { added: '', addedFrom: '', addedTo: '' }),
    ...tag('activity', !!v.activity, label(ACTIVITY, v.activity), { activity: '' }),
    ...tag('trips', !!v.trips, v.trips === 'custom' ? `Deliveries (30 days): ${v.minTrips || 0} to ${v.maxTrips || 'any'}` : `Deliveries (30 days): ${label(TRIPS, v.trips)}`, { trips: '', minTrips: '', maxTrips: '' }),
    ...tag('onTime', !!v.onTime, `On time ${label(ON_TIME, v.onTime).toLowerCase()}`, { onTime: '' }),
    ...tag('failed', !!v.failed, `Failed deliveries: ${label(FAILED, v.failed)}`, { failed: '' }),
  ];

  return (
    <div>
      <PageHeader title="Drivers" subtitle={branch ? `Drivers of ${branch.name}` : 'Everyone who drives: what they have now, and how they do'} actions={<><ImportButton kind="drivers" /><ExportButton list="drivers" filters={filters} count={list.total} />{canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add driver</Button>}</>} />
      <StatStrip>
        <StatCard label="Active drivers" value={summary ? st('active') : '—'} hint={summary ? `${summary.total} in total` : undefined} icon={<UsersRound />} />
        <StatCard label="Available" value={summary ? a('available') : '—'} hint="Free for a trip" icon={<CircleCheck />} />
        <StatCard label="On a trip" value={summary ? a('on_trip') : '—'} hint="On the road now" icon={<Route />} />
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
            { key: 'name', header: 'Driver', cell: (d) => <span className="flex items-center gap-3"><Avatar name={d.fullName} /><span><span className="font-medium">{d.fullName}</span><span className="block text-xs text-muted">{d.code} · {d.phone}</span></span></span> },
            { key: 'employment', header: 'Works as', cell: (d) => employmentOf(d.employmentType) },
            ...(s.can('vehicles.view') ? [{ key: 'assigned', header: 'Assigned vehicle', keep: true, about: 'The vehicle they have from day to day.', cell: (d: Driver) => (d.assigned ? <>{d.assigned.registration}<span className="block text-xs text-muted">{words(d.assigned.type)}</span></> : <span className="text-muted">None</span>) }] : []),
            ...((s.moduleOn('shipments') || s.moduleOn('passengers')) && (s.can('vehicles.view') || s.can('shipments.view')) ? [{ key: 'now', header: 'Out now', keep: true, about: 'The vehicle they have on the road right now, and what for.', cell: (d: Driver) => <OutWith now={d.now} show="vehicle" /> }] : []),
            ...(s.branches.length > 1 ? [{ key: 'branch', header: 'Branch', cell: (d: Driver) => s.branches.find((b) => b.id === d.branchId)?.name ?? '—' }] : []),
            { key: 'licence', header: 'Licence expires', cell: (d) => <LicenceDate date={d.licenceExpiresAt} /> },
            { key: 'work', header: 'Last 30 days', align: 'right', cell: (d) => <Work d={d} /> },
            { key: 'last', header: 'Last trip', cell: (d) => (d.work?.lastTripAt ? ago(d.work.lastTripAt) : <span className="text-muted">Never</span>) },
            { key: 'status', header: 'Status', cell: (d) => <Badge status={driverState(d)}>{words(driverState(d))}</Badge> },
          ]}
          empty={
            v.q || state || licence || tags.length ? (
              <EmptyState title="No drivers match" action={<Button variant="secondary" onClick={() => F.reset(['sort', 'limit'])}>Clear filters</Button>}>Try another search or fewer filters.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="truck" show3d={s.branding.show3d} motion={s.motion} size={120} />} title={branch ? `No drivers in ${branch.name}` : 'No drivers yet'}>{canAdd ? 'Add your first driver to send out shipments.' : 'Drivers appear here once someone adds them.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>
      <FilterDrawer open={panel} onClose={() => setPanel(false)} eyebrow="Drivers" values={v} defaults={F.defaults} onApply={(d) => F.set({ ...d, state: '', chip: d.states || d.licence ? '' : v.chip })}>
        {(d, set) => (
          <>
            <FilterSection title="Status" hint="Pick one or more.">
              <MultiChips label="Status" value={d.states || d.state} onChange={(states) => set({ states, state: '' })} items={STATES.map((k) => ({ value: k, label: words(k) }))} />
            </FilterSection>
            {allBranches && (
              <FilterSection title="Branch" hint="Pick one or more.">
                <MultiChips label="Branch" value={d.branches} onChange={(branches) => set({ branches })} items={s.branches.map((b) => ({ value: b.id, label: b.name }))} />
              </FilterSection>
            )}
            <FilterSection title="Work in the last 30 days">
              <ChoiceChips label="Last trip" value={d.activity} onChange={(activity) => set({ activity })} items={ACTIVITY} />
              <p className="text-xs font-medium text-muted sm:col-span-2">Deliveries made</p>
              <ChoiceChips label="Deliveries" value={d.trips} onChange={(t) => set({ trips: t })} items={TRIPS} />
              {d.trips === 'custom' && (
                <>
                  <Input type="number" min={0} label="At least" value={d.minTrips} onChange={(e) => set({ minTrips: e.target.value })} />
                  <Input type="number" min={0} label="At most" value={d.maxTrips} onChange={(e) => set({ maxTrips: e.target.value })} />
                </>
              )}
              <p className="text-xs font-medium text-muted sm:col-span-2">On time</p>
              <ChoiceChips label="On time" value={d.onTime} onChange={(onTime) => set({ onTime })} items={ON_TIME} />
              <p className="text-xs font-medium text-muted sm:col-span-2">Failed or returned deliveries</p>
              <ChoiceChips label="Failed" value={d.failed} onChange={(failed) => set({ failed })} items={FAILED} />
            </FilterSection>
            <FilterSection title="Licence" hint="When it expires, and its class.">
              <ChoiceChips label="Licence" value={d.licence} onChange={(licence) => set({ licence })} items={LICENCE} />
              {d.licence === 'custom' && (
                <>
                  <Input type="date" label="From" value={d.licenceFrom} max={d.licenceTo || undefined} onChange={(e) => set({ licenceFrom: e.target.value })} />
                  <Input type="date" label="To" value={d.licenceTo} min={d.licenceFrom || undefined} onChange={(e) => set({ licenceTo: e.target.value })} />
                </>
              )}
              {classes.length > 0 && <MultiChips label="Licence class" value={d.classes} onChange={(c: string) => set({ classes: c })} items={classes.map((c) => ({ value: c, label: `Class ${c}` }))} />}
            </FilterSection>
            <FilterSection title="Works with you as">
              <MultiChips label="Works with you as" value={d.employment} onChange={(employment) => set({ employment })} items={EMPLOYMENT} />
            </FilterSection>
            <FilterSection title="Added">
              <ChoiceChips label="Added" value={d.added} onChange={(added) => set({ added })} items={ADDED} />
              {d.added === 'custom' && (
                <>
                  <Input type="date" label="From" value={d.addedFrom} max={d.addedTo || undefined} onChange={(e) => set({ addedFrom: e.target.value })} />
                  <Input type="date" label="To" value={d.addedTo} min={d.addedFrom || undefined} onChange={(e) => set({ addedTo: e.target.value })} />
                </>
              )}
            </FilterSection>
          </>
        )}
      </FilterDrawer>
      {adding && canAdd && <DriverForm driver={null} onClose={() => setAdding(false)} onSaved={(id) => { setAdding(false); router.push(`/drivers/${id}`); }} />}
    </div>
  );
}

/** Deliveries, on time and failed, in the last 30 days. */
function Work({ d }: { d: Driver }) {
  const w = d.work;
  if (!w || !w.trips) return <span className="text-muted">{w?.failed ? <span className="text-bad">{w.failed} failed</span> : 'No deliveries'}</span>;
  return (
    <span className="tabular-nums">
      {w.trips} {w.trips === 1 ? 'delivery' : 'deliveries'}
      <span className={`block text-xs ${w.onTime !== null && w.onTime < 90 ? 'text-warn' : 'text-muted'}`}>
        {w.onTime}% on time{w.failed ? <span className="text-bad"> · {w.failed} failed</span> : null}
      </span>
    </span>
  );
}
