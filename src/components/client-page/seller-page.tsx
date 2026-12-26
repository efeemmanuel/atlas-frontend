/** /s/<token>: a client's own page. Today in numbers, on a map and in a list with the codes; after signing in also the days before, what they owe and what is held for them. */
'use client';
import { Download, Lock, LogOut, Mail, Phone, Plus } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useMemo, useState, useSyncExternalStore } from 'react';
import type { FeeFrom } from '@/components/cash/types';
import { freshness, useLive, useNow } from '@/components/command/data';
import { GoalPin, MovingPin, VehiclePin } from '@/components/map/icons';
import { PublicMap } from '@/components/map/lazy';
import type { Pin } from '@/components/map/map-view';
import { Badge, Button, EmptyState, Input, Notice, Panel, Select, Skeleton, StatCard, Tabs, TextLink, useToast } from '@/components/ui';
import { api, download } from '@/lib/api';
import { addressLine, day, exactMoney, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { BusinessHeader } from './business-header';
import { DaysBefore } from './days-before';
import { DeliveriesList } from './deliveries-list';
import { newRow, Row, RowsEditor, toDelivery } from './rows-editor';
import { ClientSignIn } from './sign-in';
import { ASK_FEE, ClientDelivery, ClientPageAnswer, SellerPage } from './types';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const WHY = 'Enter your phone number to see your earlier days and your bills. No password.';

export function ClientOwnPage() {
  const { token } = useParams<{ token: string }>();
  const [version, setVersion] = useState(0);
  const [signing, setSigning] = useState(false);
  const { data: x, error } = useLive<ClientPageAnswer>(`/client-page/${token}`, 20, version);
  const again = () => setVersion((v) => v + 1);
  if (!x) return error ? <Panel><EmptyState title="Can't show this page">{error}</EmptyState></Panel> : <Panel><Skeleton className="h-64 w-full" /></Panel>;
  const signed = () => { setSigning(false); again(); };
  if ('signIn' in x) return <ClientSignIn token={token} business={x.business} why="Enter your phone number to see your deliveries. No password." onDone={signed} />;
  if (signing) return <ClientSignIn token={token} business={x.business} why={WHY} onDone={signed} onCancel={() => setSigning(false)} />;
  return <Dashboard token={token} page={x} offline={!!error} again={again} onSignIn={() => setSigning(true)} />;
}

function Dashboard({ token, page: x, offline, again, onSignIn }: { token: string; page: SellerPage; offline: boolean; again: () => void; onSignIn: () => void }) {
  const toast = useToast();
  const { busy, error: failed, run } = useSave();
  const [adding, setAdding] = useState(false);
  const [tab, setTab] = useState<'today' | 'later' | 'before'>('today');
  const b = x.business, cash = (n: number) => exactMoney(n, b.currency), c = x.counts;
  const now = x.deliveries.filter((d) => d.today), later = x.deliveries.filter((d) => !d.today);
  const withdraw = (id: string) => run(async () => { await api(`/client-page/${token}/requests/${id}/withdraw`, { method: 'POST' }); toast('Taken back.'); again(); });
  const leave = () => run(async () => { await api('/client-session', { method: 'DELETE', body: { token } }); setTab('today'); again(); });

  if (adding) return <div className="space-y-4"><BusinessHeader business={b}>{x.client}</BusinessHeader><SendDeliveries token={token} page={x} onClose={() => setAdding(false)} onSent={() => { setAdding(false); again(); }} /></div>;
  return (
    <div className="space-y-4">
      <BusinessHeader business={b} action={x.signed && <Button size="sm" variant="ghost" busy={busy} icon={<LogOut aria-hidden className="h-4 w-4" />} onClick={leave}>Sign out</Button>}>{x.client}</BusinessHeader>
      {offline && <Notice tone="warn">No connection right now. This is the last we heard.</Notice>}
      {failed && <Notice>{failed}</Notice>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Today" value={c.all} />
        <StatCard label="On the way" value={c.onTheWay} />
        <StatCard label="Delivered" value={c.delivered} />
        <StatCard label="Not delivered" value={c.failed} tone={c.failed ? 'bad' : undefined} />
        {(x.may.cash || c.collected > 0) && <div className="col-span-2 sm:col-span-1"><StatCard label="Collected for you" value={cash(c.collected)} about="What your customers paid at the door today for the goods themselves." /></div>}
      </div>
      {x.may.send && <Button size="lg" className="w-full" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Send a delivery</Button>}
      <LiveMap rows={now} country={b.country} />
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
      <Panel title="Your deliveries" action={now.length > 0 && <Button size="sm" variant="secondary" disabled={busy} icon={<Download aria-hidden className="h-4 w-4" />} onClick={() => run(() => download(`/client-page/${token}/file`))}>Today in Excel</Button>}>
        <Tabs value={tab} onChange={setTab} items={[{ value: 'today', label: 'Today', count: now.length }, ...(later.length ? [{ value: 'later' as const, label: 'Later', count: later.length }] : []), { value: 'before', label: 'Days before' }]} />
        <div className="mt-4">
          {tab === 'before' ? (x.signed ? <DaysBefore token={token} currency={b.currency} zone={b.timezone} today={x.today} /> : <Locked onSignIn={onSignIn} />)
            : (tab === 'later' ? later : now).length ? <DeliveriesList share={x.may.share} token={token} rows={tab === 'later' ? later : now} zone={b.timezone} today={x.today} />
            : <p className="text-sm text-muted">Nothing today yet.</p>}
        </div>
      </Panel>
      {x.money ? <Money money={x.money} cash={cash} /> : tab !== 'before' && <Panel><Locked onSignIn={onSignIn} /></Panel>}
      {(b.phone || b.email) && (
        <Panel title="Questions?">
          <p className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {b.phone && <a href={`tel:${b.phone}`} className="inline-flex items-center gap-2 font-medium text-fg hover:underline"><Phone className="h-4 w-4 text-muted" />{b.phone}</a>}
            {b.email && <a href={`mailto:${b.email}`} className="inline-flex items-center gap-2 font-medium text-fg hover:underline"><Mail className="h-4 w-4 text-muted" />{b.email}</a>}
          </p>
        </Panel>
      )}
      {x.openUntil && <p className="text-center text-xs text-muted">Keep this link to yourself: whoever has it sees today&apos;s deliveries and their codes. It opens by itself until {when(x.openUntil, b.timezone)}.</p>}
    </div>
  );
}

function Locked({ onSignIn }: { onSignIn: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="flex min-w-0 items-center gap-2 text-sm text-muted"><Lock aria-hidden className="h-4 w-4 shrink-0" />Your earlier days and your bills open with your phone number.</p>
      <Button size="sm" variant="secondary" onClick={onSignIn}>Open them</Button>
    </div>
  );
}

/** The riders who have something of theirs, and where it goes. Nothing on the road, no map. */
function LiveMap({ rows, country }: { rows: ClientDelivery[]; country: string }) {
  const calm = useSyncExternalStore(() => () => {}, still, () => true);
  const now = useNow(15_000);
  const pins = useMemo(() => {
    const list: Pin[] = [], seen = new Set<string>();
    // By delivery, not by name: two riders can both be called Musa. Sorted, so a rider with several keeps the same pin.
    for (const d of [...rows].sort((a, b) => (a.id < b.id ? -1 : 1))) {
      if (!d.position) continue;
      if (d.destination) list.push({ id: `to-${d.id}`, lat: d.destination.latitude, lng: d.destination.longitude, label: `To ${d.receiver ?? d.number}`, node: <GoalPin />, z: 1 });
      // One rider can have several of them.
      const { latitude, longitude, heading, seenAt, recent } = d.position, key = `${latitude},${longitude}`, type = d.vehicleType ?? 'motorbike';
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({ id: `rider-${d.id}`, lat: latitude, lng: longitude, heading, seenAt, recent, label: d.rider || 'Rider', z: 2, node: heading === null ? <VehiclePin type={type} state="on_road" /> : <MovingPin type={type} state="on_road" fresh={freshness(seenAt, now)} /> });
    }
    return list;
  }, [rows, now]);
  if (!pins.length) return null;
  return <Panel pad={false}><div className="h-64 sm:h-80"><PublicMap gentle country={country} motion={!calm} pins={pins} /></div></Panel>;
}

function Money({ money: { owes, collected: c }, cash }: { money: NonNullable<SellerPage['money']>; cash: (n: number) => string }) {
  if (!owes.total && !(c.ready + c.coming)) return null;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {owes.total > 0 && (
        <Panel title="You owe">
          <p className="text-2xl font-semibold tabular-nums text-fg">{cash(owes.total)}</p>
          <ul className="mt-2 space-y-1 text-sm text-muted">
            {owes.invoices.map((i) => <li key={i.number}>{i.token ? <TextLink href={`/i/${i.token}`}>{i.number}</TextLink> : i.number}: {cash(i.left)}, {i.late ? <span className="text-bad">was due {day(i.dueOn)}</span> : `due ${day(i.dueOn)}`}</li>)}
            {owes.notBilled.count > 0 && <li>{owes.notBilled.count === 1 ? '1 delivery' : `${owes.notBilled.count} deliveries`} not on a bill yet: {cash(owes.notBilled.amount)}</li>}
          </ul>
        </Panel>
      )}
      {c.ready + c.coming > 0 && (
        <Panel title="Held for you">
          <p className="text-2xl font-semibold tabular-nums text-fg">{cash(c.ready + c.coming)}</p>
          <ul className="mt-2 space-y-1 text-sm text-muted">
            {c.ready > 0 && <li>{cash(c.ready)} is ready to be paid to you</li>}
            {c.coming > 0 && <li>{cash(c.coming)} is still being checked</li>}
          </ul>
        </Panel>
      )}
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
  const payers = (Object.keys(ASK_FEE) as FeeFrom[]).filter((k) => (k === 'goods' ? collects && rows.every((r) => Number(r.collect) > 0) : k !== 'receiver' || x.may.cash));
  const payer = payers.includes(feeFrom) ? feeFrom : 'paid';
  const from = x.usual.pickup && addressLine(x.usual.pickup) === pickup.trim() ? place(x.usual.pickup) : pickup.trim() ? { line1: pickup.trim() } : undefined;
  const send = () => run(async () => {
    await api(`/client-page/${token}/requests`, { method: 'POST', body: { deliveries: rows.map((r) => ({ ...toDelivery(r), ...(from && { pickup: from }), ...(deliverOn && { deliverOn }), feeFrom: payer })) } });
    toast(rows.length === 1 ? 'Sent. You see here when it is accepted.' : `${rows.length} deliveries sent. You see here when they are accepted.`);
    onSent();
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!busy) send(); }} className="space-y-4">
      <Panel title="Send a delivery"><RowsEditor rows={rows} onChange={setRows} currency={x.business.currency} collects={x.may.cash} phoneNeeded most={30} /></Panel>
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
