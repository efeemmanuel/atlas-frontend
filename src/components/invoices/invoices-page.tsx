/** Invoices: what is owed, what is late, and what was delivered without anybody asking for the money. */
'use client';
import { AlarmClock, FileWarning, HandCoins, Plus, ReceiptText } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ExportButton } from '@/components/exports/export-button';
import { useGet } from '@/components/platform/types';
import { Model } from '@/components/three/lazy';
import { Avatar, Button, DataTable, EmptyState, Notice, PageHeader, Pager, Panel, QuickFilters, SearchBox, StatCard, StatStrip, Toolbar, useUrlFilters } from '@/components/ui';
import { day, exactMoney, money } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';
import { InvoiceTabs } from './invoice-tabs';
import { PayDialog } from './pay-dialog';
import { MoneySummary, SalesBadge, SalesInvoice, ToInvoice, useInvoiceRights } from './types';

export function InvoicesPage() {
  const s = useSession();
  const router = useRouter();
  const may = useInvoiceRights();
  const F = useUrlFilters({ q: '', show: '', limit: '20' });
  const { q, show } = F.values;
  const waiting = show === 'to-invoice';
  const [paying, setPaying] = useState(false);
  const branch: Record<string, string> = s.branchId ? { branchId: s.branchId } : {};
  const filters = { search: q, ...(!waiting && { status: show }), ...branch };
  const list = useList<SalesInvoice | ToInvoice>(waiting ? '/invoices/to-invoice' : '/invoices', filters, Number(F.values.limit) || 20);
  const sum = useGet<MoneySummary>(`/invoices/summary${s.branchId ? `?branchId=${s.branchId}` : ''}`);
  const t = sum.data;
  const cur = t?.currency ?? s.branding.currency;
  const pick = (v: string) => F.set({ show: v });
  const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
  const branchCol = s.branches.length > 1 ? [{ key: 'branch', header: 'Branch', cell: (i: { branchId: string }) => s.branches.find((b) => b.id === i.branchId)?.name ?? '—' }] : [];
  const customer = { key: 'customer', header: 'Customer', cell: (i: { customer: string }) => <span className="flex items-center gap-2.5"><Avatar name={i.customer} size="sm" />{i.customer}</span> };

  return (
    <div>
      <PageHeader title="Invoices" subtitle="Who has paid, and who still owes you" actions={<>
        <ExportButton list="invoices" filters={{ search: q, status: waiting ? '' : show, ...branch }} count={waiting ? undefined : list.total} />
        {may.pay && <Button variant={may.alone ? 'secondary' : 'primary'} icon={<HandCoins className="h-4 w-4" />} onClick={() => setPaying(true)}>Record payment</Button>}
        {may.alone && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/invoices/new')}>New invoice</Button>}
      </>} />
      <InvoiceTabs at="invoices" />
      <StatStrip>
        <StatCard label="Owed to you" value={t ? money(t.owed, cur) : '—'} hint={t ? many(t.open, 'open invoice') : ' '} icon={<ReceiptText />} />
        <StatCard label="Late" value={t ? money(t.late, cur) : '—'} hint={t ? (t.lateCount ? many(t.lateCount, 'invoice') + ' past the date' : 'Nothing late') : ' '} icon={<AlarmClock />} />
        <StatCard label="Received this month" value={t ? money(t.received, cur) : '—'} hint="Payments recorded" icon={<HandCoins />} />
        <StatCard label="Not invoiced yet" value={t ? money(t.toInvoice, cur) : '—'} hint={t ? (t.toInvoiceCount ? `${t.toInvoiceCount} delivered and waiting` : 'Everything is invoiced') : ' '} icon={<FileWarning />} />
      </StatStrip>
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={q} onChange={(v) => F.set({ q: v })} placeholder={waiting ? 'Search order, delivery or customer' : 'Search invoice, order or customer'} />} />
        <QuickFilters value={show} onChange={pick} items={[
          { value: '', label: 'All' }, { value: 'open', label: 'To pay', count: t?.open }, { value: 'overdue', label: 'Overdue', count: t?.lateCount, tone: 'bad' }, { value: 'paid', label: 'Paid' }, { value: 'void', label: 'Cancelled' },
          { value: 'to-invoice', label: 'Not invoiced yet', count: t?.toInvoiceCount, tone: 'warn' },
        ]} />
        {waiting ? (
          <DataTable<ToInvoice>
            rows={list.loading ? undefined : (list.rows as ToInvoice[] | undefined)} loading={list.loading} rowKey={(o) => o.id} rowHref={(o) => (may.make ? (o.kind === 'order' ? `/invoices/new?order=${o.id}` : `/invoices/new?customer=${o.customerPartnerId}&branch=${o.branchId}`) : o.kind === 'order' ? `/orders/${o.id}` : o.count === 1 ? `/shipments/${o.id}` : `/customers/${o.customerPartnerId}`)}
            columns={[
              { key: 'number', header: 'What', cell: (o) => <span className="font-medium">{o.number ?? `${o.count} deliveries`}</span> }, customer, ...branchCol,
              { key: 'date', header: 'Since', cell: (o) => (o.orderDate ? day(o.orderDate) : '—') },
              { key: 'amount', header: 'To invoice', align: 'right', cell: (o) => <span className="font-medium tabular-nums">{exactMoney(o.amount, o.currency)}</span> },
            ]}
            empty={<EmptyState title={q ? 'Nothing matches' : 'Everything delivered is invoiced'}>{q ? 'Try another search.' : 'Orders and deliveries show up here once they are delivered and have no invoice.'}</EmptyState>}
          />
        ) : (
          <DataTable<SalesInvoice>
            rows={list.loading ? undefined : (list.rows as SalesInvoice[] | undefined)} loading={list.loading} rowKey={(i) => i.id} rowHref={(i) => `/invoices/${i.id}`}
            columns={[
              { key: 'number', header: 'Invoice', cell: (i) => <><span className="font-medium">{i.number}</span>{i.order && <span className="block text-xs text-muted">{i.order}</span>}</> }, customer,
              { key: 'due', header: 'Pay by', cell: (i) => <span className={i.overdue ? 'text-bad' : ''}>{day(i.dueOn)}</span> },
              { key: 'issued', header: 'Date', cell: (i) => day(i.issuedOn) },
              ...branchCol,
              { key: 'total', header: 'Total', align: 'right', cell: (i) => <span className="tabular-nums">{exactMoney(i.total, i.currency)}</span> },
              { key: 'left', header: 'Left to pay', align: 'right', cell: (i) => <span className={`tabular-nums ${i.left ? 'font-medium' : 'text-muted'}`}>{i.left ? exactMoney(i.left, i.currency) : '—'}</span> },
              { key: 'status', header: 'Status', cell: (i) => <SalesBadge invoice={i} /> },
            ]}
            empty={q || show ? <EmptyState title="No invoices match" action={<Button variant="secondary" onClick={() => F.reset(['limit'])}>Clear filters</Button>}>Try another search or fewer filters.</EmptyState>
              : <EmptyState art={<Model kind="parcel" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="No invoices yet">{may.alone ? 'Make the first one.' : may.make ? 'Make one from an order: open the order, or look under “Not invoiced yet”.' : 'Invoices appear here once someone makes them.'}</EmptyState>}
          />
        )}
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>
      {paying && <PayDialog onClose={() => setPaying(false)} onDone={() => { setPaying(false); list.reload(); sum.reload(); }} />}
    </div>
  );
}
