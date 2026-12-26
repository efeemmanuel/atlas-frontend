/** Cash collected at the door: who holds it, what waits for a second count, transfers to look up, and what each client is owed. Second tab of Today. */
'use client';
import { ClientLink, RiderLink } from '@/components/record-links';
import { AlertTriangle, HandCoins, Landmark, Package, Wallet } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ReactNode, useState } from 'react';
import { ExportButton } from '@/components/exports/export-button';
import { METHODS } from '@/components/billing/types';
import { useGet } from '@/components/platform/types';
import { Badge, Button, Column, DataTable, EmptyState, Notice, PageHeader, Pager, Panel, QuickFilters, SearchBox, StatCard, StatStrip, Toolbar, useUrlFilters } from '@/components/ui';
import { day, exactMoney, money, when } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';
import { PayClientDialog, TransferDialog } from './dialogs';
import { TodayTabs } from './panels';
import { CashHandover, CashSummary, Client, Collection, HandoverBadge, Holder, Payout, useCashRights } from './types';

const TABS = ['drivers', 'counts', 'transfers', 'clients', 'payments'] as const;
type Tab = (typeof TABS)[number];
/** Buttons inside a row that is itself a link: only the button must react. */
const Own = ({ children }: { children: ReactNode }) => <span onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>{children}</span>;

export function CashPage() {
  const s = useSession();
  const F = useUrlFilters({ q: '', tab: 'drivers', show: '', limit: '20' });
  const tab: Tab = TABS.find((t) => t === F.values.tab) ?? 'drivers';
  const [version, setVersion] = useState(0);
  const sum = useGet<CashSummary>(`/cash/summary${s.branchId ? `?branchId=${s.branchId}` : ''}`);
  const t = sum.data, cur = t?.currency ?? s.branding.currency;
  const { q } = F.values;
  const changed = () => { setVersion(version + 1); sum.reload(); };
  const p: TabProps = { q, branchId: s.branchId, limit: Number(F.values.limit) || 20, onLimit: (l) => F.set({ limit: String(l) }), onChanged: changed };

  return (
    <div>
      <PageHeader title="Cash on delivery" subtitle="What was collected at the door, who holds it and whose it is" actions={<ExportButton list="cash" filters={{ search: q, branchId: s.branchId }} />} />
      <TodayTabs at="cash" />
      <StatStrip>
        <StatCard label="With riders" value={t ? money(t.held, cur) : '—'} hint={t ? (t.holders ? `${t.holders} ${t.holders === 1 ? 'person holds' : 'people hold'} cash` : 'Nobody holds cash') : ' '} icon={<HandCoins />} about="Cash collected at the door that nobody in the office has counted yet." />
        <StatCard label="Transfers to check" value={t ? money(t.transfers, cur) : '—'} hint={t ? `${t.transferCount} to look up in the bank` : ' '} icon={<Landmark />} tone={t?.transferCount ? 'warn' : undefined} />
        <StatCard label="Owed to clients" value={t ? money(t.clients, cur) : '—'} hint={t ? `${t.clientCount} to pay` : ' '} icon={<Wallet />} about="Money for goods that is in the office and not yet paid to the client. What riders still hold comes on top." />
        <StatCard label="Missing" value={t ? money(t.short, cur) : '—'} hint={t ? (t.shortCount ? `From ${t.shortCount} hand-over${t.shortCount === 1 ? '' : 's'}` : 'Nothing is missing') : ' '} icon={<AlertTriangle />} tone={t?.short ? 'bad' : undefined} about="What two people counted was less than what was collected, and it isn't brought or let off yet." />
      </StatStrip>
      {sum.error && <div className="mb-4"><Notice>{sum.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={q} onChange={(v) => F.set({ q: v })} placeholder={tab === 'clients' || tab === 'payments' ? 'Search client' : tab === 'transfers' ? 'Search delivery, receiver or rider' : 'Search rider'} />} />
        <QuickFilters value={tab} onChange={(v) => F.set({ tab: v, q: '', show: '' })} items={[
          { value: 'drivers', label: 'Riders' }, { value: 'counts', label: 'Counts', count: t?.waiting, tone: 'warn' }, { value: 'transfers', label: 'Transfers', count: t?.transferCount, tone: 'warn' }, { value: 'clients', label: 'Clients', count: t?.clientCount }, { value: 'payments', label: 'Paid to clients' },
        ]} />
        {tab === 'drivers' && <Drivers key={version} {...p} />}
        {tab === 'counts' && <Counts key={version} {...p} />}
        {tab === 'transfers' && <Transfers key={version} {...p} />}
        {tab === 'clients' && <Clients key={version} {...p} />}
        {tab === 'payments' && <Payments key={version} {...p} />}
      </Panel>
    </div>
  );
}

interface TabProps { q: string; branchId: string; limit: number; onLimit: (l: number) => void; onChanged: () => void }
function Rows<T>({ path, p, columns, rowKey, rowHref, empty, extra }: { path: string; p: TabProps; columns: Column<T>[]; rowKey: (r: T) => string; rowHref?: (r: T) => string; empty: ReactNode; extra?: Record<string, string> }) {
  const list = useList<T>(path, { search: p.q, branchId: p.branchId, ...extra }, p.limit);
  return (
    <>
      {list.error && <div className="p-4"><Notice>{list.error}</Notice></div>}
      <DataTable<T> rows={list.rows} loading={list.loading} rowKey={rowKey} rowHref={rowHref} columns={columns} empty={p.q ? <EmptyState title="Nothing found">Try another search.</EmptyState> : empty} />
      <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={p.onLimit} />
    </>
  );
}
const amount = (n: number, currency: string, tone = '') => <span className={`tabular-nums ${n ? `font-medium ${tone}` : 'text-muted'}`}>{n ? exactMoney(n, currency) : '—'}</span>;

function Drivers(p: TabProps) {
  const s = useSession();
  const may = useCashRights();
  const router = useRouter();
  const query = (h: Holder) => new URLSearchParams(h.driverId ? { driver: h.driverId, name: h.who } : { carrier: h.who });
  return (
    <Rows<Holder> path="/cash/holders" p={p} rowKey={(h) => h.driverId ?? h.who}
      columns={[
        { key: 'who', header: 'Who', cell: (h) => <><span className="font-medium"><RiderLink id={h.driverId}>{h.who}</RiderLink></span>{!h.driverId && <span className="block text-xs text-muted">From outside</span>}</> },
        { key: 'cash', header: 'Cash', align: 'right', cell: (h) => <>{amount(h.cash, h.currency)}{h.deliveries > 0 && <span className="block text-xs text-muted">{h.deliveries} {h.deliveries === 1 ? 'delivery' : 'deliveries'}</span>}</> },
        { key: 'since', header: 'Since', cell: (h) => (h.since ? when(h.since, s.branding.timezone) : '—') },
        { key: 'transfers', header: 'Transfers to check', align: 'right', cell: (h) => amount(h.transfers, h.currency) },
        { key: 'short', header: 'Missing from before', align: 'right', cell: (h) => amount(h.short, h.currency, 'text-bad') },
        ...(may.receive ? [{ key: 'do', header: '', align: 'right' as const, cell: (h: Holder) => h.cash > 0 && <Button size="sm" variant="secondary" onClick={() => router.push(`/today/cash/give-in?${query(h)}`)}>Take the cash</Button> }] : []),
      ]}
      empty={<EmptyState icon={<Package />} title="Nobody holds cash">When a delivery has money to collect, it shows here from the moment the rider has it.</EmptyState>}
    />
  );
}

function Counts(p: TabProps) {
  const s = useSession();
  return (
    <Rows<CashHandover> path="/cash/handovers" p={p} rowKey={(h) => h.id} rowHref={(h) => `/today/cash/${h.id}`}
      columns={[
        { key: 'number', header: 'Count', cell: (h) => <><span className="font-medium">{h.number}</span><span className="block text-xs text-muted">{when(h.at, s.branding.timezone)}</span></> },
        { key: 'who', header: 'From', cell: (h) => <><RiderLink id={h.driverId}>{h.who}</RiderLink><span className="block text-xs text-muted">{h.deliveries} {h.deliveries === 1 ? 'delivery' : 'deliveries'}</span></> },
        { key: 'by', header: 'Counted by', cell: (h) => [h.countedBy, h.confirmedBy].filter(Boolean).join(' and ') },
        { key: 'counted', header: 'Counted', align: 'right', cell: (h) => <span className="tabular-nums">{h.counted === null ? 'Hidden' : exactMoney(h.counted, h.currency)}</span> },
        { key: 'short', header: 'Missing', align: 'right', cell: (h) => amount(h.short, h.currency, 'text-bad') },
        { key: 'status', header: 'Status', cell: (h) => <HandoverBadge handover={h} /> },
      ]}
      empty={<EmptyState title="No cash was given in yet">When a rider is back, open Riders and take their cash. A second person counts it here.</EmptyState>}
    />
  );
}

function Transfers(p: TabProps) {
  const s = useSession();
  const may = useCashRights();
  const [open, setOpen] = useState<Collection | null>(null);
  return (
    <>
      <Rows<Collection> path="/cash/collections" extra={{ show: 'transfer' }} p={p} rowKey={(c) => c.id} rowHref={(c) => `/shipments/${c.shipmentId}`}
        columns={[
          { key: 'shipment', header: 'Delivery', cell: (c) => <><span className="font-medium">{c.shipment}</span><span className="block text-xs text-muted">{c.receiver}</span></> },
          { key: 'at', header: 'Said on', cell: (c) => when(c.at, s.branding.timezone) },
          { key: 'who', header: 'Rider', cell: (c) => <RiderLink id={c.driverId}>{c.who}</RiderLink> },
          { key: 'amount', header: 'Amount', align: 'right', cell: (c) => amount(c.collected ?? 0, c.currency) },
          ...(may.confirm ? [{ key: 'do', header: '', align: 'right' as const, cell: (c: Collection) => <Own><Button size="sm" variant="secondary" onClick={() => setOpen(c)}>Look in the bank</Button></Own> }] : []),
        ]}
        empty={<EmptyState title="No transfers to check">When a receiver says they paid by transfer, somebody looks here whether it came.</EmptyState>}
      />
      {open && <TransferDialog money={open} onClose={() => setOpen(null)} onDone={p.onChanged} />}
    </>
  );
}

function Clients(p: TabProps) {
  const s = useSession();
  const may = useCashRights();
  const [open, setOpen] = useState<Client | null>(null);
  return (
    <>
      <Rows<Client> path="/cash/clients" p={p} rowKey={(c) => c.id} rowHref={s.can('partners.view') ? (c) => `/customers/${c.id}` : undefined}
        columns={[
          { key: 'client', header: 'Client', cell: (c) => <span className="font-medium">{c.client}</span> },
          { key: 'ready', header: 'Ready to pay', align: 'right', about: 'In the office: counted by two people, or seen in the bank.', cell: (c) => <>{amount(c.ready, c.currency)}{c.deliveries > 0 && <span className="block text-xs text-muted">{c.deliveries} {c.deliveries === 1 ? 'delivery' : 'deliveries'}</span>}</> },
          { key: 'coming', header: 'Not in the office yet', align: 'right', cell: (c) => amount(c.coming, c.currency) },
          { key: 'since', header: 'Oldest from', cell: (c) => (c.since ? when(c.since, s.branding.timezone) : '—') },
          ...(may.payout ? [{ key: 'do', header: '', align: 'right' as const, cell: (c: Client) => c.ready > 0 && <Own><Button size="sm" variant="secondary" onClick={() => setOpen(c)}>Pay</Button></Own> }] : []),
        ]}
        empty={<EmptyState title="No client is owed anything">Money collected for a client&apos;s goods shows here until they are paid.</EmptyState>}
      />
      {open && <PayClientDialog client={open} onClose={() => setOpen(null)} onDone={p.onChanged} />}
    </>
  );
}

function Payments(p: TabProps) {
  return (
    <Rows<Payout> path="/cash/payouts" p={p} rowKey={(o) => o.id} rowHref={(o) => `/today/cash/payments/${o.id}`}
      columns={[
        { key: 'number', header: 'Payment', cell: (o) => <><span className="font-medium">{o.number}</span><span className="block text-xs text-muted">{day(o.paidOn)}</span></> },
        { key: 'client', header: 'Client', cell: (o) => <ClientLink id={o.customerPartnerId}>{o.client}</ClientLink> },
        { key: 'how', header: 'How', cell: (o) => <>{METHODS[o.method]}{o.reference && <span className="block text-xs text-muted">{o.reference}</span>}</> },
        { key: 'amount', header: 'Amount', align: 'right', cell: (o) => amount(o.amount, o.currency) },
        { key: 'status', header: 'Status', cell: (o) => (o.reversedAt ? <Badge>Taken back</Badge> : <Badge tone="ok">Paid</Badge>) },
      ]}
      empty={<EmptyState title="No client was paid yet">Open Clients to see who is owed something.</EmptyState>}
    />
  );
}
