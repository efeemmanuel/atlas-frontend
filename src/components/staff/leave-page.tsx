/** Leave of everyone: what waits, who is away, and when, as a list or on a calendar. */
'use client';
import { CalendarCheck2, CalendarDays, CalendarOff, Clock, LayoutList, Plane, Settings2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ExportMenu } from '@/components/exports/export-button';
import { useGet } from '@/components/platform/types';
import { ActiveFilters, Button, DataTable, EmptyState, FilterButton, FilterDrawer, FilterSection, Input, ListSelect, Notice, PageHeader, Pager, Panel, QuickFilters, SavedViews, SearchBox, SortMenu, StatCard, StatStrip, Tabs, Toolbar, useUrlFilters } from '@/components/ui';
import { ago, day } from '@/lib/format';
import { useList } from '@/lib/records';
import { days, LeaveBadge, span, Who } from './bits';
import { LeaveCalendar } from './leave-calendar';
import { LeaveRow, LeaveSetup, Places } from './types';
import { useWorkplace } from './workplace';

type Summary = Record<'waiting' | 'away' | 'coming' | 'week' | 'approved' | 'declined' | 'cancelled' | 'total' | 'days', number>;

export function LeavePage() {
  const w = useWorkplace();
  const router = useRouter();
  const name = w.atlas ? 'atlas-leave' : 'leave';
  const F = useUrlFilters({ view: 'list', q: '', show: '', typeId: '', departmentId: '', from: '', to: '', sort: 'newest', limit: '20' }, name);
  const v = F.values;
  const [filtering, setFiltering] = useState(false);
  const { data: n } = useGet<Summary>(`${w.api}/leave/summary${w.branchId ? `?branchId=${w.branchId}` : ''}`);
  const types = useGet<LeaveSetup>(`${w.api}/leave-setup`).data?.types ?? [];
  const departments = useGet<Places>(w.can('staff.view') ? `${w.api}/departments` : null).data?.departments ?? [];
  const filters = { q: v.q, show: v.show, typeId: v.typeId, departmentId: v.departmentId, from: v.from, to: v.to, branchId: w.branchId, sort: v.sort };
  const list = useList<LeaveRow>(`${w.api}/leave`, filters, Number(v.limit) || 20);
  const chosen = [
    v.typeId && { key: 'type', label: types.find((t) => t.id === v.typeId)?.name ?? 'Kind', onRemove: () => F.set({ typeId: '' }) },
    v.departmentId && { key: 'department', label: departments.find((d) => d.id === v.departmentId)?.name ?? 'Department', onRemove: () => F.set({ departmentId: '' }) },
    v.from && { key: 'from', label: `From ${day(v.from)}`, onRemove: () => F.set({ from: '' }) },
    v.to && { key: 'to', label: `To ${day(v.to)}`, onRemove: () => F.set({ to: '' }) },
  ].filter((x) => !!x);

  return (
    <div>
      <PageHeader title="Leave" subtitle="Who asked, who is away and who is coming back" actions={<>{w.can('leave.setup') && <Button variant="secondary" icon={<Settings2 className="h-4 w-4" />} onClick={() => router.push(`${w.home}/leave/setup`)}>Set up leave</Button>}{w.can('leave.export') && <ExportMenu path={`${w.api}/files/leave`} filters={filters} count={list.total} />}</>} />
      <StatStrip>
        <StatCard label="Waiting" value={n?.waiting ?? '—'} hint="For a decision" icon={<Clock />} tone={n?.waiting ? 'warn' : undefined} />
        <StatCard label="Away today" value={n?.away ?? '—'} hint="On leave" icon={<CalendarOff />} />
        <StatCard label="Coming up" value={n?.coming ?? '—'} hint={n ? `${n.week} in the next 7 days` : undefined} icon={<Plane />} />
        <StatCard label="Days this year" value={n?.days ?? '—'} hint="Approved working days" icon={<CalendarCheck2 />} />
      </StatStrip>
      <div className="mb-4"><Tabs value={v.view} onChange={(view) => F.set({ view })} items={[{ value: 'list', label: 'Requests', icon: <LayoutList /> }, { value: 'calendar', label: 'Calendar', icon: <CalendarDays /> }]} /></div>
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      {v.view === 'calendar' ? <LeaveCalendar departments={departments} departmentId={v.departmentId} onDepartment={(departmentId) => F.set({ departmentId })} /> : (
        <Panel pad={false}>
          <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search name, number or kind" />}>
            <FilterButton count={chosen.length} onClick={() => setFiltering(true)} />
            <SortMenu value={v.sort} onChange={(sort) => F.set({ sort })} options={[{ value: 'newest', label: 'Asked last' }, { value: 'starts', label: 'By first day' }, { value: 'longest', label: 'Longest first' }]} />
            <SavedViews list={name} values={v} onPick={(x) => F.set({ ...F.defaults, ...x })} />
          </Toolbar>
          <QuickFilters value={v.show} onChange={(show) => F.set({ show })} items={[
            { value: '', label: 'All', count: n?.total }, { value: 'waiting', label: 'Waiting', count: n?.waiting, tone: 'warn' }, { value: 'away', label: 'Away today', count: n?.away }, { value: 'coming', label: 'Coming up', count: n?.coming },
            { value: 'approved', label: 'Approved', count: n?.approved }, { value: 'declined', label: 'Not approved', count: n?.declined }, { value: 'cancelled', label: 'Called off', count: n?.cancelled },
          ]} />
          {chosen.length > 0 && <ActiveFilters items={chosen} onClear={() => F.set({ typeId: '', departmentId: '', from: '', to: '' })} />}
          <DataTable
            rows={list.rows} loading={list.loading} rowKey={(r) => r.id} rowHref={(r) => `${w.home}/leave/requests/${r.id}`}
            columns={[
              { key: 'who', header: 'Who', cell: (r) => <Who name={r.name} note={r.department ?? r.jobTitle} /> },
              { key: 'type', header: 'Leave', cell: (r) => <>{r.type}<span className="block text-xs text-muted">{r.number}, asked {ago(r.askedAt)}</span></> },
              { key: 'when', header: 'When', cell: (r) => <>{span(r.startsOn, r.endsOn)}<span className="block text-xs text-muted">{days(r.days)}</span></> },
              { key: 'relief', header: 'Takes over', cell: (r) => r.relief ?? '—' },
              { key: 'status', header: 'Status', cell: (r) => <><LeaveBadge status={r.status} />{r.decidedByName && <span className="mt-1 block text-xs text-muted">by {r.decidedByName}</span>}</> },
            ]}
            empty={<EmptyState title={n?.total ? 'No leave matches' : 'No leave yet'} action={!!n?.total && <Button variant="secondary" onClick={() => F.reset(['sort', 'limit'])}>Clear filters</Button>}>{n?.total ? 'Try another search or filter.' : 'Requests show here as soon as somebody asks.'}</EmptyState>}
          />
          <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
        </Panel>
      )}
      <FilterDrawer open={filtering} onClose={() => setFiltering(false)} eyebrow="Leave" values={v} defaults={F.defaults} onApply={(x) => F.set(x)}>
        {(draft, set) => (
          <>
            <FilterSection title="What and who">
              <ListSelect label="Kind of leave" none="Every kind" options={types.map((t) => ({ id: t.id, label: t.name }))} value={draft.typeId} onChange={(typeId) => set({ typeId })} />
              {departments.length > 0 && <ListSelect label="Department" none="Every department" options={departments.map((d) => ({ id: d.id, label: d.name }))} value={draft.departmentId} onChange={(departmentId) => set({ departmentId })} />}
            </FilterSection>
            <FilterSection title="Away between" hint="Leave that touches these days">
              <div className="grid grid-cols-2 gap-3">
                <Input label="From" type="date" value={draft.from} max={draft.to || undefined} onChange={(e) => set({ from: e.target.value })} />
                <Input label="To" type="date" value={draft.to} min={draft.from || undefined} onChange={(e) => set({ to: e.target.value })} />
              </div>
            </FilterSection>
          </>
        )}
      </FilterDrawer>
    </div>
  );
}
