/** What riders are owed for their deliveries, and what they were paid. A tab of Today. */
'use client';
import { RiderLink } from '@/components/record-links';
import { useState } from 'react';
import { TodayTabs } from '@/components/cash/panels';
import { Badge, Button, DataTable, EmptyState, Notice, PageHeader, Pager, Panel, QuickFilters, SearchBox, TextLink, Toolbar, useUrlFilters } from '@/components/ui';
import { day, exactMoney } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';
import { PayRiderDialog } from './dialogs';
import { OwedRider, RiderPayment } from './types';

export function PayPage() {
  const F = useUrlFilters({ q: '', show: 'owed', limit: '20' });
  const { q, show, limit } = F.values, paid = show === 'paid';
  const p = { q, limit: Number(limit) || 20, onLimit: (l: number) => F.set({ limit: String(l) }) };
  return (
    <div>
      <PageHeader title="Rider pay" subtitle="What riders earned for their deliveries, and what they were paid" />
      <TodayTabs at="pay" />
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={q} onChange={(v) => F.set({ q: v })} placeholder={paid ? 'Search payment or rider' : 'Search rider'} />} />
        <QuickFilters value={paid ? 'paid' : 'owed'} onChange={(v) => F.set({ show: v, q: '' })} items={[{ value: 'owed', label: 'To pay' }, { value: 'paid', label: 'Paid' }]} />
        {paid ? <Paid {...p} /> : <Owed {...p} />}
      </Panel>
    </div>
  );
}

interface P { q: string; limit: number; onLimit: (l: number) => void }
function Owed({ q, limit, onLimit }: P) {
  const s = useSession();
  const list = useList<OwedRider>('/rider-pay', { search: q, branchId: s.branchId }, limit);
  const [open, setOpen] = useState<OwedRider | null>(null);
  return (
    <>
      {list.error && <div className="p-4"><Notice>{list.error}</Notice></div>}
      <DataTable<OwedRider> rows={list.rows} loading={list.loading} rowKey={(r) => r.id}
        columns={[
          { key: 'who', header: 'Rider', cell: (r) => (s.can('drivers.view') ? <TextLink href={`/drivers/${r.id}`}>{r.who}</TextLink> : <span className="font-medium">{r.who}</span>) },
          { key: 'n', header: 'Deliveries', align: 'right', cell: (r) => <>{r.deliveries}{r.unpriced > 0 && <span className="block text-xs text-warn">{r.unpriced} without a price</span>}</> },
          { key: 'since', header: 'Since', cell: (r) => day(r.since.slice(0, 10)) },
          { key: 'holds', header: 'Cash with them', align: 'right', cell: (r) => <span className="tabular-nums">{r.holds ? exactMoney(r.holds, r.currency) : '—'}</span> },
          { key: 'owed', header: 'To pay', align: 'right', cell: (r) => <span className="font-medium tabular-nums">{r.owed ? exactMoney(r.owed, r.currency) : '—'}</span> },
          { key: 'do', header: '', align: 'right', cell: (r) => r.owed > 0 && <Button size="sm" variant="secondary" onClick={() => setOpen(r)}>Pay</Button> },
        ]}
        empty={q ? <EmptyState title="Nothing found">Try another search.</EmptyState> : <EmptyState title="Nobody is owed anything">Say what a rider earns for a delivery under Settings, Deliveries, or on their own page. It counts from then on.</EmptyState>}
      />
      <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={onLimit} />
      {open && <PayRiderDialog rider={open} branchId={s.branchId} onClose={() => setOpen(null)} onDone={() => { setOpen(null); list.reload(); }} />}
    </>
  );
}

function Paid({ q, limit, onLimit }: P) {
  const s = useSession();
  const list = useList<RiderPayment>('/rider-pay/payments', { search: q, branchId: s.branchId }, limit);
  return (
    <>
      {list.error && <div className="p-4"><Notice>{list.error}</Notice></div>}
      <DataTable<RiderPayment> rows={list.rows} loading={list.loading} rowKey={(o) => o.id} rowHref={(o) => `/today/pay/${o.id}`}
        columns={[
          { key: 'number', header: 'Payment', cell: (o) => <><span className="font-medium">{o.number}</span><span className="block text-xs text-muted">{day(o.paidOn)}</span></> },
          { key: 'who', header: 'Rider', cell: (o) => <RiderLink id={o.driverId}>{o.who}</RiderLink> },
          { key: 'n', header: 'Deliveries', align: 'right', cell: (o) => o.deliveryCount },
          { key: 'by', header: 'Paid by', cell: (o) => o.paidBy },
          { key: 'amount', header: 'Amount', align: 'right', cell: (o) => <span className="font-medium tabular-nums">{exactMoney(o.amount, o.currency)}</span> },
          { key: 'status', header: 'Status', cell: (o) => (o.reversedAt ? <Badge>Taken back</Badge> : <Badge tone="ok">Paid</Badge>) },
        ]}
        empty={q ? <EmptyState title="Nothing found">Try another search.</EmptyState> : <EmptyState title="No rider was paid yet">Payments show here once you write them down.</EmptyState>}
      />
      <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={onLimit} />
    </>
  );
}
