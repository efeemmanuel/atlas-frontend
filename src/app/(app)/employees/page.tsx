/** Employees: who works here and can sign in, and the invitations sent. */
'use client';
import { Mail, Plus, Search, Users } from 'lucide-react';
import { useState } from 'react';
import { AddEmployee } from '@/components/admin/add-employee';
import { EmployeeDrawer } from '@/components/admin/employee-drawer';
import { Invitations } from '@/components/admin/invitations';
import { Employee } from '@/components/admin/types';
import { Badge, Button, DataTable, EmptyState, Input, Notice, PageHeader, Pager, Panel, Select, Tabs } from '@/components/ui';
import { ago, words } from '@/lib/format';
import { useDebounced, useList } from '@/lib/records';
import { useSession } from '@/lib/session';

export default function EmployeesPage() {
  const s = useSession();
  const [tab, setTab] = useState<'people' | 'invitations'>('people');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [sent, setSent] = useState(0); // counts invitations made here, so their list starts afresh
  const list = useList<Employee>('/employees', { search: useDebounced(q).trim(), status });

  return (
    <div>
      <PageHeader title="Employees" subtitle="The people who can sign in to your business" actions={s.can('employees.invite') && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add employee</Button>} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <div className="px-4 pt-2"><Tabs value={tab} onChange={setTab} items={[{ value: 'people', label: 'People', icon: <Users /> }, { value: 'invitations', label: 'Invitations', icon: <Mail /> }]} /></div>
        {tab === 'invitations' && <Invitations key={sent} />}
        {tab === 'people' && (
          <>
            <div className="flex flex-wrap gap-3 border-b border-line p-4">
              <div className="min-w-56 flex-1"><Input type="search" aria-label="Search employees" placeholder="Search name or email" maxLength={100} icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} /></div>
              <div className="w-40">
                <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">Any status</option>
                  <option value="active">Active</option>
                  <option value="deactivated">Deactivated</option>
                </Select>
              </div>
            </div>
            <DataTable
              rows={list.rows}
              loading={list.loading}
              rowKey={(e) => e.id}
              onRowClick={(e) => setOpen(e.id)}
              columns={[
                { key: 'name', header: 'Employee', cell: (e) => <><span className="font-medium">{e.fullName}</span><span className="block text-xs text-muted">{e.email}</span></> },
                { key: 'phone', header: 'Phone', className: 'whitespace-nowrap', cell: (e) => e.phone ?? '—' },
                { key: 'seen', header: 'Last sign-in', className: 'whitespace-nowrap', cell: (e) => (e.lastLoginAt ? ago(e.lastLoginAt) : 'Never') },
                { key: 'status', header: 'Status', cell: (e) => <span className="flex flex-wrap gap-1.5"><Badge status={e.status}>{words(e.status)}</Badge>{e.isOwner && <Badge tone="brand" dot={false}>Owner</Badge>}</span> },
              ]}
              empty={<EmptyState title="No employees match">Try another search or clear the filters.</EmptyState>}
            />
            <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
          </>
        )}
      </Panel>
      {open && <EmployeeDrawer key={open} id={open} onClose={() => setOpen(null)} onChanged={list.reload} />}
      {adding && (
        <AddEmployee
          onClose={() => setAdding(false)}
          onInvited={() => { setAdding(false); setSent((n) => n + 1); setTab('invitations'); }}
          onCreated={(id) => { setAdding(false); list.reload(); setTab('people'); setOpen(id); }}
        />
      )}
    </div>
  );
}
