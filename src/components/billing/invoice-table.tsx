/** A list of invoices: every business's (for Atlas), or one business's. */
'use client';
import { DataTable, EmptyState, Notice, Pager, Panel, QuickFilters, SearchBox, Toolbar } from '@/components/ui';
import { day, exactMoney } from '@/lib/format';
import { useList } from '@/lib/records';
import { InvoiceBadge, InvoiceRow, leftOf } from './types';

type Counts = Partial<Record<'open' | 'overdue' | 'notice' | 'paid' | 'void', number>>;
interface Filters { values: { status: string; q: string }; set: (v: { status?: string; q?: string }) => void }

export function InvoiceTable({ side, F, counts, tenantId, title }: { side: 'atlas' | 'business'; /** Left out: no search and no filters. */ F?: Filters; counts?: Counts; tenantId?: string; title?: string }) {
  const v = F?.values ?? { status: '', q: '' };
  const list = useList<InvoiceRow>(side === 'atlas' ? '/platform/billing/invoices' : '/billing/invoices', { status: v.status, q: v.q, ...(tenantId && { tenantId }) });
  const many = side === 'atlas' && !tenantId;
  return (
    <Panel pad={false} title={title}>
      {list.error && <div className="p-4"><Notice>{list.error}</Notice></div>}
      {F && many && <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search business or invoice number" />} />}
      {F && (
        <QuickFilters
          value={v.status}
          onChange={(status) => F.set({ status })}
          items={[{ value: '', label: 'All' }, ...(many ? [{ value: 'notice', label: 'Says it paid', count: counts?.notice }] : []), { value: 'overdue', label: 'Overdue', count: counts?.overdue }, { value: 'open', label: 'To pay', count: counts?.open }, { value: 'paid', label: 'Paid', count: counts?.paid }, ...(many ? [{ value: 'void', label: 'Cancelled', count: counts?.void }] : [])]}
        />
      )}
      <DataTable
        rows={list.rows}
        loading={list.loading}
        rowKey={(i) => i.id}
        rowHref={(i) => `${side === 'atlas' ? '/platform' : ''}/billing/${i.id}`}
        columns={[
          { key: 'number', header: 'Invoice', cell: (i) => <><span className="font-medium tabular-nums">{i.number}</span><span className="block text-xs text-muted">{day(i.issuedOn)}</span></> },
          ...(many ? [{ key: 'tenant', header: 'Business', cell: (i: InvoiceRow) => i.tenant }] : []),
          { key: 'due', header: 'Pay by', className: 'whitespace-nowrap', cell: (i) => day(i.dueOn) },
          { key: 'total', header: 'Amount', className: 'whitespace-nowrap tabular-nums', cell: (i) => <>{exactMoney(i.total, i.currency)}{i.status === 'open' && i.paid > 0 && <span className="block text-xs text-muted">{exactMoney(leftOf(i), i.currency)} left</span>}</> },
          { key: 'status', header: 'Status', cell: (i) => <InvoiceBadge invoice={i} /> },
        ]}
        empty={v.q || v.status ? <EmptyState title="No invoices match">Try another search or filter.</EmptyState> : <EmptyState title="No invoices yet">{side === 'atlas' ? 'They show here once a business is billed, or when you make one.' : 'Your bills from Atlas show here.'}</EmptyState>}
      />
      <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
    </Panel>
  );
}
