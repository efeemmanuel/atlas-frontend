/** Employees: cards, chips (incl. invitations), search, filters, saved views, sort and paging. */
'use client';
import { Clock, Plus, UserCheck, Users, UserX } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ExportButton } from '@/components/exports/export-button';
import { AddEmployee } from '@/components/admin/add-employee';
import { Invitations } from '@/components/admin/invitations';
import { RolesToChoose } from '@/components/admin/roles-to-choose';
import { Employee } from '@/components/admin/types';
import { ImportButton } from '@/components/imports/import-button';
import {
  Avatar, Badge, Button, DataTable, EmptyState, Notice, PageHeader, Pager, Panel, QuickFilters, SavedViews, SearchBox, SortMenu, StatCard, StatStrip, Toolbar, useSummary, useUrlFilters,
} from '@/components/ui';
import { ago, words } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';

type Summary = { byStatus: Record<string, number>; total: number; invited: number };

export default function EmployeesPage() {
  const s = useSession();
  const router = useRouter();
  const F = useUrlFilters({ q: '', chip: '', sort: 'name', limit: '20' }, 'employees');
  const v = F.values;
  const [adding, setAdding] = useState(false);
  const [sent, setSent] = useState(0); // counts invitations made here, so their list starts afresh
  const invites = v.chip === 'invitations';
  const filters = { search: v.q, status: invites ? '' : v.chip, sort: v.sort };
  const list = useList<Employee>('/employees', filters, Number(v.limit) || 20);
  const summary = useSummary<Summary>('/employees/summary', '', `${sent}`);
  const n = (k: string) => summary?.byStatus[k] ?? 0;

  return (
    <div>
      <PageHeader title="Users and access" subtitle="Who can sign in, their role and their branches" actions={<><ImportButton kind="employees" /><ExportButton list="employees" filters={filters} count={list.total} />{s.can('employees.manage') && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add user</Button>}</>} />
      {s.can('roles.manage') && <RolesToChoose />}
      <StatStrip>
        <StatCard label="Users" value={summary?.total ?? '—'} hint="Everyone with a sign-in" icon={<Users />} />
        <StatCard label="Active" value={summary ? n('active') : '—'} hint="Can sign in" icon={<UserCheck />} />
        <StatCard label="Deactivated" value={summary ? n('deactivated') : '—'} hint="Kept for history" icon={<UserX />} />
        <StatCard label="Invitations waiting" value={summary?.invited ?? '—'} hint="Not accepted yet" icon={<Clock />} tone={summary?.invited ? 'warn' : undefined} />
      </StatStrip>
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        {!invites && (
          <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search name or email" />}>
            <SortMenu value={v.sort} onChange={(sort) => F.set({ sort })} options={[{ value: 'name', label: 'Name A–Z' }, { value: 'newest', label: 'Newest first' }, { value: 'last_login', label: 'Signed in recently' }]} />
            <SavedViews list="employees" values={v} onPick={(vals) => F.set({ ...F.defaults, ...vals })} />
          </Toolbar>
        )}
        <div className={invites ? 'pt-4' : ''}>
          <QuickFilters
            value={v.chip}
            onChange={(chip) => F.set({ chip })}
            items={[
              { value: '', label: 'All', count: summary?.total },
              { value: 'active', label: 'Active', count: summary && n('active') },
              { value: 'deactivated', label: 'Deactivated', count: summary && n('deactivated') },
              { value: 'invitations', label: 'Invitations', count: summary?.invited, tone: 'warn' },
            ]}
          />
        </div>
        {invites ? (
          <div className="border-t border-line"><Invitations key={sent} /></div>
        ) : (
          <>
            <DataTable
              rows={list.rows}
              loading={list.loading}
              rowKey={(e) => e.id}
              rowHref={(e) => `/employees/${e.id}`}
              columns={[
                { key: 'name', header: 'Employee', cell: (e) => <span className="flex items-center gap-3"><Avatar name={e.fullName} /><span><span className="font-medium">{e.fullName}</span><span className="block text-xs text-muted">{e.email}</span></span></span> },
                { key: 'phone', header: 'Phone', cell: (e) => e.phone ?? '—' },
                { key: 'seen', header: 'Last sign-in', cell: (e) => (e.lastLoginAt ? ago(e.lastLoginAt) : 'Never') },
                { key: 'status', header: 'Status', cell: (e) => <span className="flex flex-wrap gap-1.5"><Badge status={e.status}>{words(e.status)}</Badge>{e.isOwner && <Badge tone="brand" dot={false}>Owner</Badge>}</span> },
              ]}
              empty={<EmptyState title="No employees match" action={<Button variant="secondary" onClick={() => F.reset(['sort', 'limit'])}>Clear filters</Button>}>Try another search or chip.</EmptyState>}
            />
            <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
          </>
        )}
      </Panel>
      {adding && (
        <AddEmployee
          onClose={() => setAdding(false)}
          onInvited={() => { setAdding(false); setSent((x) => x + 1); F.set({ chip: 'invitations' }); }}
          onCreated={(id) => { setAdding(false); router.push(`/employees/${id}`); }}
        />
      )}
    </div>
  );
}
