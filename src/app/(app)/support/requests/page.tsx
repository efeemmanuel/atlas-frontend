/** What this business asked the people who run Atlas, and their answers. */
'use client';
import { MessagesSquare } from 'lucide-react';
import { SupportHead } from '@/components/support/support-tabs';
import { KINDS, STATUS, SupportRow } from '@/components/support/types';
import { Badge, DataTable, EmptyState, Notice, Pager, Panel, QuickFilters, SearchBox, Toolbar, useUrlFilters } from '@/components/ui';
import { ago } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';

export default function RequestsPage() {
  const s = useSession();
  const F = useUrlFilters({ q: '', status: '' });
  const list = useList<SupportRow>('/support', { q: F.values.q, status: F.values.status });
  const everyone = s.can('billing.manage');
  return (
    <div>
      <SupportHead at="requests" subtitle={everyone ? 'What your business has asked Atlas' : 'Your requests to Atlas'} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={F.values.q} onChange={(q) => F.set({ q })} placeholder="Search subject or number" />} />
        <QuickFilters value={F.values.status} onChange={(status) => F.set({ status })} items={[{ value: '', label: 'All' }, ...Object.entries(STATUS.business).map(([value, x]) => ({ value, label: x.label }))]} />
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(r) => r.id}
          rowHref={(r) => `/support/${r.id}`}
          columns={[
            { key: 'subject', header: 'Request', cell: (r) => <><span className={r.unread ? 'font-semibold' : 'font-medium'}>{r.subject}</span>{r.unread && <span className="ml-2 align-middle"><Badge tone="brand">New reply</Badge></span>}<span className="block text-xs text-muted">{r.number}. {KINDS[r.kind]}</span></> },
            ...(everyone ? [{ key: 'who', header: 'Started by', cell: (r: SupportRow) => (r.startedBy === 'atlas' ? 'Atlas' : (r.createdByName ?? '—')) }] : []),
            { key: 'last', header: 'Last message', className: 'whitespace-nowrap', cell: (r) => ago(r.lastMessageAt) },
            { key: 'status', header: 'Status', cell: (r) => <Badge tone={STATUS.business[r.status].tone}>{STATUS.business[r.status].label}</Badge> },
          ]}
          empty={F.values.q || F.values.status
            ? <EmptyState title="No requests match">Try another search or filter.</EmptyState>
            : <EmptyState icon={<MessagesSquare />} title="No requests yet">Stuck, or missing something? Write to us and the reply shows here and by email.</EmptyState>}
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
    </div>
  );
}
