/** /s/<token>: a client's own page. They send deliveries, follow them, and see what they owe and what is held for them. No session here; the token is the key. */
'use client';
import { ChevronRight, Mail, Phone, Plus } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { FeeFrom } from '@/components/cash/types';
import { useLive } from '@/components/command/data';
import { Badge, Button, EmptyState, Input, Notice, Panel, Select, Skeleton, Tabs, TextLink, useToast } from '@/components/ui';
import { DEFAULT_BRAND } from '@/lib/appearance';
import { api } from '@/lib/api';
import { addressLine, clock, day, exactMoney } from '@/lib/format';
import { useSave } from '@/lib/records';
import { newRow, Row, RowsEditor, toDelivery } from './rows-editor';
import { ASK_FEE, SellerPage } from './types';

const DONE = ['delivered', 'returned'];
const SAYS: Record<string, string> = { draft: 'Accepted', assigned: 'Accepted', ready: 'Accepted', dispatched: 'On the way', in_transit: 'On the way', delivered: 'Delivered', delivery_failed: "Couldn't deliver", returned: 'Returned' };

/** The business a page without a sign-in belongs to: its logo, its name, and one line under it. */
export function BusinessHeader({ business: b, children }: { business: { name: string; logoUrl: string | null; brandColor: string | null }; children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.style.setProperty('--brand', b.brandColor ?? DEFAULT_BRAND);
  }, [b.brandColor]);
  return (
    <header className="flex items-center gap-3">
      {/* The business's own logo, from wherever they keep it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {b.logoUrl ? <img src={b.logoUrl} alt="" className="h-10 w-10 rounded-ctl object-contain" /> : <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-ctl bg-brand font-semibold text-brand-fg">{b.name.slice(0, 1)}</span>}
      <div className="min-w-0"><p className="truncate font-semibold text-fg">{b.name}</p><p className="text-sm text-muted">{children}</p></div>
    </header>
  );
}

export function ClientOwnPage() {
  const { token } = useParams<{ token: string }>();
  const toast = useToast();
  const { busy, error: failed, run } = useSave();
  const [version, setVersion] = useState(0);
  const [adding, setAdding] = useState(false);
  const [tab, setTab] = useState<'open' | 'done'>('open');
  const { data: x, error } = useLive<SellerPage>(`/client-page/${token}`, 30, version);
  if (!x) return error ? <Panel><EmptyState title="Can't show this page">{error}</EmptyState></Panel> : <Panel><Skeleton className="h-64 w-full" /></Panel>;

  const b = x.business, cash = (n: number) => exactMoney(n, b.currency);
  const again = () => setVersion((v) => v + 1);
  const open = x.deliveries.filter((d) => !DONE.includes(d.status)), done = x.deliveries.filter((d) => DONE.includes(d.status));
  const rows = tab === 'open' ? open : done;
  const withdraw = (id: string) => run(async () => { await api(`/client-page/${token}/requests/${id}/withdraw`, { method: 'POST' }); toast('Taken back.'); again(); });

  if (adding) return <div className="space-y-4"><BusinessHeader business={b}>{x.client}</BusinessHeader><SendDeliveries token={token} page={x} onClose={() => setAdding(false)} onSent={() => { setAdding(false); setTab('open'); again(); }} /></div>;
  return (
    <div className="space-y-4">
      <BusinessHeader business={b}>{x.client}</BusinessHeader>
      {error && <Notice tone="warn">No connection right now. This is the last we heard.</Notice>}
      {failed && <Notice>{failed}</Notice>}
      <Button size="lg" className="w-full" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Send a delivery</Button>
      {(x.owes.total > 0 || x.collected.ready + x.collected.coming > 0) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {x.owes.total > 0 && (
            <Panel title="You owe">
              <p className="text-2xl font-semibold tabular-nums text-fg">{cash(x.owes.total)}</p>
              <ul className="mt-2 space-y-1 text-sm text-muted">
                {x.owes.invoices.map((i) => <li key={i.number}>{i.token ? <TextLink href={`/i/${i.token}`}>{i.number}</TextLink> : i.number}: {cash(i.left)}, {i.late ? <span className="text-bad">was due {day(i.dueOn)}</span> : `due ${day(i.dueOn)}`}</li>)}
                {x.owes.notBilled.count > 0 && <li>{x.owes.notBilled.count === 1 ? '1 delivery' : `${x.owes.notBilled.count} deliveries`} not on a bill yet: {cash(x.owes.notBilled.amount)}</li>}
              </ul>
            </Panel>
          )}
          {x.collected.ready + x.collected.coming > 0 && (
            <Panel title="Collected for you">
              <p className="text-2xl font-semibold tabular-nums text-fg">{cash(x.collected.ready + x.collected.coming)}</p>
              <ul className="mt-2 space-y-1 text-sm text-muted">
                {x.collected.ready > 0 && <li>{cash(x.collected.ready)} is ready to be paid to you</li>}
                {x.collected.coming > 0 && <li>{cash(x.collected.coming)} is still being checked</li>}
              </ul>
            </Panel>
          )}
        </div>
      )}
      {x.requests.length > 0 && (
        <Panel title="Sent by you">
          <ul className="divide-y divide-line">
            {x.requests.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 text-sm">
                  <p className="font-medium text-fg">{r.details.receiverName}</p>
                  <p className="truncate text-muted">{addressLine(r.details.address)}</p>
                  {r.status === 'refused' && <p className="text-bad">{b.name} can&apos;t take it: {r.reason}</p>}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <Badge tone={r.status === 'refused' ? 'bad' : 'warn'}>{r.status === 'refused' ? 'Refused' : 'Waiting'}</Badge>
                  {r.status === 'waiting' && <Button size="sm" variant="ghost" disabled={busy} aria-label={`Take back the delivery to ${r.details.receiverName}`} onClick={() => withdraw(r.id)}>Take back</Button>}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <Panel title="Your deliveries">
        <Tabs value={tab} onChange={setTab} items={[{ value: 'open', label: 'Under way', count: open.length }, { value: 'done', label: 'Last 30 days', count: done.length }]} />
        {rows.length ? (
          <ul className="mt-3 divide-y divide-line">
            {rows.map((d) => (
              <li key={d.id}>
                <Link href={`/s/${token}/${d.id}`} className="flex items-center justify-between gap-3 py-3 text-sm hover:bg-surface-2">
                  <span className="min-w-0">
                    <span className="block font-medium text-fg">{d.receiver ?? d.number}</span>
                    <span className="block truncate text-muted">{d.place}</span>
                    <span className="block text-xs text-muted">{[d.number, d.rider && !DONE.includes(d.status) && `with ${d.rider}`, d.deliveredAt ? `${day(d.deliveredAt)}, ${clock(d.deliveredAt, b.timezone)}` : d.arrivesAt ? `arrives about ${clock(d.arrivesAt, b.timezone)}` : d.dueBy && `for ${d.dueBy === x.today ? 'today' : day(d.dueBy)}`].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2"><Badge status={d.status}>{SAYS[d.status] ?? d.status}</Badge><ChevronRight aria-hidden className="h-4 w-4 text-muted" /></span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="mt-4 text-sm text-muted">{tab === 'open' ? 'Nothing under way.' : 'Nothing delivered in the last 30 days.'}</p>}
      </Panel>
      {(b.phone || b.email) && (
        <Panel title="Questions?">
          <p className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {b.phone && <a href={`tel:${b.phone}`} className="inline-flex items-center gap-2 font-medium text-fg hover:underline"><Phone className="h-4 w-4 text-muted" />{b.phone}</a>}
            {b.email && <a href={`mailto:${b.email}`} className="inline-flex items-center gap-2 font-medium text-fg hover:underline"><Mail className="h-4 w-4 text-muted" />{b.email}</a>}
          </p>
        </Panel>
      )}
      <p className="text-center text-xs text-muted">Keep this link to yourself: whoever has it sees this page.</p>
    </div>
  );
}

function SendDeliveries({ token, page: x, onClose, onSent }: { token: string; page: SellerPage; onClose: () => void; onSent: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [rows, setRows] = useState<Row[]>(() => [newRow()]);
  const [pickup, setPickup] = useState(x.usual.pickup ? addressLine(x.usual.pickup) : '');
  const [deliverOn, setDeliverOn] = useState(x.today);
  const [feeFrom, setFeeFrom] = useState<FeeFrom>(x.usual.feeFrom);
  const collects = rows.some((r) => Number(r.collect) > 0);
  // Out of the money for the goods only works when there is some, on every one of them.
  const payers = (Object.keys(ASK_FEE) as FeeFrom[]).filter((k) => k !== 'goods' || (collects && rows.every((r) => Number(r.collect) > 0)));
  const payer = payers.includes(feeFrom) ? feeFrom : 'paid';
  const from = x.usual.pickup && addressLine(x.usual.pickup) === pickup.trim() ? place(x.usual.pickup) : pickup.trim() ? { line1: pickup.trim() } : undefined;
  const send = () => run(async () => {
    await api(`/client-page/${token}/requests`, { method: 'POST', body: { deliveries: rows.map((r) => ({ ...toDelivery(r), ...(from && { pickup: from }), ...(deliverOn && { deliverOn }), feeFrom: payer })) } });
    toast(rows.length === 1 ? 'Sent. You see here when it is accepted.' : `${rows.length} deliveries sent. You see here when they are accepted.`);
    onSent();
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!busy) send(); }} className="space-y-4">
      <Panel title="Send a delivery"><RowsEditor rows={rows} onChange={setRows} currency={x.business.currency} phoneNeeded most={30} /></Panel>
      <Panel title={rows.length > 1 ? 'The same for all of them' : 'Pickup and payment'}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Input label="Pick up from" required maxLength={200} placeholder="Your shop or house" value={pickup} onChange={(e) => setPickup(e.target.value)} /></div>
          <Input label="Deliver on" type="date" required min={x.today} value={deliverOn} onChange={(e) => setDeliverOn(e.target.value)} />
          <Select label="Who pays for the delivery" value={payer} onChange={(e) => setFeeFrom(e.target.value as FeeFrom)}>{payers.map((k) => <option key={k} value={k}>{ASK_FEE[k]}</option>)}</Select>
        </div>
        <p className="mt-3 text-sm text-muted">{x.business.name} sets the price when they accept.</p>
      </Panel>
      {error && <Notice>{error}</Notice>}
      <div className="flex justify-end gap-2"><Button variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>{rows.length > 1 ? `Send ${rows.length} deliveries` : 'Send'}</Button></div>
    </form>
  );
}
/** Only what the API takes of an address. */
const place = (a: { line1?: string | null; city?: string | null; state?: string | null; latitude?: number | string | null; longitude?: number | string | null }) => ({
  line1: a.line1 ?? '', ...(a.city && { city: a.city }), ...(a.state && { state: a.state }), ...(a.latitude != null && a.longitude != null && { latitude: Number(a.latitude), longitude: Number(a.longitude) }),
});
