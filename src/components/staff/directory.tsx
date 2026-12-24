/** Staff: everyone who works here, as a list, as a chart of who reports to whom, and by department and team. */
'use client';
import { Building2, CalendarOff, LayoutList, Network, UserX, Users, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { ExportMenu } from '@/components/exports/export-button';
import { useGet } from '@/components/platform/types';
import { ActiveFilters, Button, DataTable, EmptyState, FilterButton, FilterDrawer, FilterSection, ListSelect, Notice, PageHeader, Pager, Panel, QuickFilters, SavedViews, SearchBox, SortMenu, StatCard, StatStrip, Tabs, Toolbar, useUrlFilters } from '@/components/ui';
import { useList } from '@/lib/records';
import { AwayBadge, PersonSelect, Who } from './bits';
import { DepartmentsView } from './departments';
import { OrgChart } from './org-chart';
import { Person, Places } from './types';
import { useWorkplace } from './workplace';

type Summary = { people: number; away: number; noDepartment: number; noManager: number; departments: number; teams: number };

export function Directory() {
  const w = useWorkplace();
  const F = useUrlFilters({ view: 'list', q: '', show: '', departmentId: '', teamId: '', managerId: '', managerName: '', sort: 'name', limit: '20' }, w.atlas ? 'atlas-staff' : 'staff');
  const v = F.values;
  const [filtering, setFiltering] = useState(false);
  const branch = w.branchId ? `?branchId=${w.branchId}` : '';
  const { data: n, reload } = useGet<Summary>(`${w.api}/summary${branch}`);
  const places = useGet<Places>(`${w.api}/departments`);
  const filters = { q: v.q, show: v.show, departmentId: v.departmentId, teamId: v.teamId, managerId: v.managerId, branchId: w.branchId, sort: v.sort };
  const list = useList<Person>(`${w.api}/people`, filters, Number(v.limit) || 20);
  const departments = places.data?.departments ?? [], teams = places.data?.teams ?? [];
  const chosen = [
    v.departmentId && { key: 'department', label: departments.find((d) => d.id === v.departmentId)?.name ?? 'Department', onRemove: () => F.set({ departmentId: '' }) },
    v.teamId && { key: 'team', label: teams.find((t) => t.id === v.teamId)?.name ?? 'Team', onRemove: () => F.set({ teamId: '' }) },
    v.managerId && { key: 'manager', label: `Under ${v.managerName || 'a line manager'}`, onRemove: () => F.set({ managerId: '', managerName: '' }) },
  ].filter((x) => !!x);
  const pick = (more: Partial<typeof v>) => F.set({ ...F.defaults, view: 'list', ...more });

  return (
    <div>
      <PageHeader title="Staff" subtitle="Who works here, where they belong and who they report to" actions={w.can('staff.export') && <ExportMenu path={`${w.api}/files/people`} filters={filters} count={list.total} />} />
      <StatStrip>
        <StatCard label="People" value={n?.people ?? '—'} hint="Who can sign in" icon={<Users />} />
        <StatCard label="Away today" value={n?.away ?? '—'} hint="On leave or out of office" icon={<CalendarOff />} />
        <StatCard label="Departments" value={n?.departments ?? '—'} hint={n ? `${n.teams} ${n.teams === 1 ? 'team' : 'teams'}` : undefined} icon={<Building2 />} />
        <StatCard label="No line manager" value={n?.noManager ?? '—'} hint="Whoever approves leave decides" icon={<UserX />} tone={n?.noManager && n.noManager > 1 ? 'warn' : undefined} />
      </StatStrip>
      <div className="mb-4"><Tabs value={v.view} onChange={(view) => F.set({ view })} items={[{ value: 'list', label: 'People', icon: <LayoutList /> }, { value: 'chart', label: 'Who reports to whom', icon: <Network /> }, { value: 'departments', label: 'Departments and teams', icon: <UsersRound /> }]} /></div>
      {(list.error || places.error) && <div className="mb-4"><Notice>{list.error || places.error}</Notice></div>}
      {v.view === 'chart' && <OrgChart />}
      {v.view === 'departments' && <DepartmentsView places={places.data} onSaved={(p) => { places.set(p); reload(); list.reload(); }} onPick={(more) => pick(more)} />}
      {v.view === 'list' && (
        <Panel pad={false}>
          <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search name, job or staff number" />}>
            <FilterButton count={chosen.length} onClick={() => setFiltering(true)} />
            <SortMenu value={v.sort} onChange={(sort) => F.set({ sort })} options={[{ value: 'name', label: 'Name A–Z' }, { value: 'department', label: 'By department' }, { value: 'newest', label: 'Newest first' }]} />
            <SavedViews list={w.atlas ? 'atlas-staff' : 'staff'} values={v} onPick={(x) => F.set({ ...F.defaults, ...x })} />
          </Toolbar>
          <QuickFilters value={v.show} onChange={(show) => F.set({ show })} items={[
            { value: '', label: 'Everyone', count: n?.people }, { value: 'in', label: 'In today', count: n && n.people - n.away }, { value: 'away', label: 'Away today', count: n?.away, tone: 'warn' },
            { value: 'no_department', label: 'No department', count: n?.noDepartment, tone: 'warn' }, { value: 'no_manager', label: 'No line manager', count: n?.noManager, tone: 'warn' },
          ]} />
          {chosen.length > 0 && <ActiveFilters items={chosen} onClear={() => F.set({ departmentId: '', teamId: '', managerId: '', managerName: '' })} />}
          <DataTable
            rows={list.rows} loading={list.loading} rowKey={(p) => p.id} rowHref={(p) => `${w.home}/staff/people/${p.id}`}
            columns={[
              { key: 'name', header: 'Person', cell: (p) => <Who name={p.name} note={p.jobTitle ?? p.email} /> },
              { key: 'department', header: 'Department', cell: (p) => <>{p.department ?? '—'}{p.teams.length > 0 && <span className="block text-xs text-muted">{p.teams.map((t) => t.name).join(', ')}</span>}</> },
              { key: 'manager', header: 'Line manager', cell: (p) => p.manager ?? '—' },
              { key: 'reports', header: 'Under them', align: 'right', cell: (p) => p.reports || '—' },
              ...(w.branches.length > 1 && !w.branchId ? [{ key: 'branch', header: 'Branch', cell: (p: Person) => w.branches.find((b) => b.id === p.branchId)?.name ?? '—' }] : []),
              { key: 'away', header: 'Today', cell: (p) => <AwayBadge away={p.away} /> },
            ]}
            empty={<EmptyState title="Nobody matches" action={<Button variant="secondary" onClick={() => F.reset(['view', 'sort', 'limit'])}>Clear filters</Button>}>Try another search or filter.</EmptyState>}
          />
          <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
        </Panel>
      )}
      <FilterDrawer open={filtering} onClose={() => setFiltering(false)} eyebrow="Staff" values={v} defaults={F.defaults} onApply={(x) => F.set(x)}>
        {(draft, set) => (
          <FilterSection title="Where they belong">
            <ListSelect label="Department" none="Every department" options={departments.map((d) => ({ id: d.id, label: d.name }))} value={draft.departmentId} onChange={(departmentId) => set({ departmentId })} />
            <ListSelect label="Team" none="Every team" options={teams.map((t) => ({ id: t.id, label: t.name }))} value={draft.teamId} onChange={(teamId) => set({ teamId })} />
            <PersonSelect me label="Line manager" none="Anyone" value={draft.managerId ? { id: draft.managerId, label: draft.managerName || 'Chosen person' } : null} onChange={(o) => set({ managerId: o?.id ?? '', managerName: o?.label ?? '' })} />
          </FilterSection>
        )}
      </FilterDrawer>
    </div>
  );
}
