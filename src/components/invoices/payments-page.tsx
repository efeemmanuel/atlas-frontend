/** Money customers paid: every payment, which invoices it covered, and who recorded it. */
'use client';
import { HandCoins } from 'lucide-react';
import { useState } from 'react';
import { METHODS } from '@/components/billing/types';
import { Avatar, Badge, Button, DataTable, EmptyState, FilterButton, FilterDrawer, FilterSection, Input, Notice, PageHeader, Pager, Panel, QuickFilters, SearchBox, TextLink, Toolbar, useUrlFilters } from '@/components/ui';
import { day, exactMoney } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';
import { InvoiceTabs } from './invoice-tabs';
import { PayDialog, ReverseDialog } from './pay-dialog';
import { SalesPayment, useInvoiceRights } from './types';

export function PaymentsPage() {
  const s = useSession();
  const may = useInvoiceRights();
  const F = useUrlFilters({ q: '', method: '', from: '', to: '', limit: '20' });
  const v = F.values;
  const [asking, setAsking] = useState<'new' | SalesPayment | null>(null);
  const [panel, setPanel] = useState(false);
  const list = useList<SalesPayment>('/customer-payments', { search: v.q, method: v.method, from: v.from, to: v.to, ...(s.branchId && { branchId: s.branchId }) }, Number(v.limit) || 20);
  const done = () => { setAsking(null); list.reload(); };
  return (
    <div>
      <PageHeader title="Payments" subtitle="Money customers paid you" actions={may.pay && <Button icon={<HandCoins className="h-4 w-4" />} onClick={() => setAsking('new')}>Record payment</Button>} />
      <InvoiceTabs at="payments" />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search number, reference or customer" />}>
          <FilterButton count={v.from || v.to ? 1 : 0} onClick={() => setPanel(true)} />
        </Toolbar>
        <QuickFilters value={v.method} onChange={(method) => F.set({ method })} items={[{ value: '', label: 'All' }, ...Object.entries(METHODS).map(([value, label]) => ({ value, label }))]} />
        <DataTable
          rows={list.rows} loading={list.loading} rowKey={(p) => p.id}
          columns={[
            { key: 'number', header: 'Payment', cell: (p) => <><span className="font-medium">{p.number}</span><span className="block text-xs text-muted">{day(p.paidOn)}</span></> },
            { key: 'customer', header: 'Customer', cell: (p) => <span className="flex items-center gap-2.5"><Avatar name={p.customer} size="sm" /><span>{p.customer}<span className="flex flex-wrap gap-x-2 text-xs">{p.invoices?.map((i) => <TextLink key={i.id} href={`/invoices/${i.id}`}>{i.number}</TextLink>)}</span></span></span> },
            { key: 'how', header: 'How', cell: (p) => <>{METHODS[p.method] ?? p.method}{p.reference && <span className="block text-xs text-muted">{p.reference}</span>}</> },
            { key: 'by', header: 'Recorded by', cell: (p) => p.recordedBy },
            { key: 'amount', header: 'Amount', align: 'right', cell: (p) => <span className={`font-medium tabular-nums ${p.reversedAt ? 'text-muted line-through' : ''}`}>{exactMoney(p.amount, p.currency)}</span> },
            { key: 'state', header: 'Status', cell: (p) => (p.reversedAt ? <><Badge tone="neutral">Reversed</Badge><span className="mt-1 block text-xs text-muted">{p.reverseReason}</span></> : may.reverse ? <Button size="sm" variant="ghost" onClick={() => setAsking(p)}>Reverse</Button> : <Badge tone="ok">Received</Badge>) },
          ]}
          empty={F.count(['limit']) ? <EmptyState title="No payments match" action={<Button variant="secondary" onClick={() => F.reset(['limit'])}>Clear filters</Button>}>Try another search or other dates.</EmptyState> : <EmptyState title="No payments yet">Money you record on invoices shows up here.</EmptyState>}
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>
      <FilterDrawer open={panel} onClose={() => setPanel(false)} eyebrow="Payments" values={v} defaults={F.defaults} onApply={(d) => F.set(d)}>
        {(d, set) => (
          <FilterSection title="Date paid">
            <Input label="From" type="date" value={d.from} max={d.to || undefined} onChange={(e) => set({ from: e.target.value })} />
            <Input label="To" type="date" value={d.to} min={d.from || undefined} onChange={(e) => set({ to: e.target.value })} />
          </FilterSection>
        )}
      </FilterDrawer>
      {asking === 'new' && <PayDialog onClose={() => setAsking(null)} onDone={done} />}
      {asking && asking !== 'new' && <ReverseDialog payment={{ ...asking, whole: asking.amount }} currency={asking.currency} onClose={() => setAsking(null)} onDone={done} />}
    </div>
  );
}
