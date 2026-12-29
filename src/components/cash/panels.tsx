/** The tabs of Today, and the money of one delivery, one rider and one client on their own pages. */
'use client';
import { HandCoins } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLive, withQuery } from '@/components/command/data';
import { useGet } from '@/components/platform/types';
import { RelatedList } from '@/components/related-list';
import { FullShipment } from '@/components/shipments/types';
import { Badge, Button, Fact, Facts, Notice, Panel, Tabs, TextLink } from '@/components/ui';
import { day, exactMoney } from '@/lib/format';
import { useSession } from '@/lib/session';
import { usePayRights } from '@/components/rider-pay/types';
import { CorrectDialog, PayClientDialog, TransferDialog } from './dialogs';
import { CashHandover, Client, Collection, payerWords, HandoverBadge, MoneyBadge, Payout, useCashRights } from './types';

const TABS = { deliveries: '/today', requests: '/today/requests', cash: '/today/cash', pay: '/today/pay', close: '/today/close' };
export function TodayTabs({ at }: { at: keyof typeof TABS }) {
  const s = useSession();
  const router = useRouter();
  const cash = useCashRights().view, pay = usePayRights().pay, ends = s.branding.switches.closeDay && s.can('private.prices') && s.can('cash.view'), sees = s.can('shipments.view') && s.can('partners.view');
  const { data } = useLive<{ total: number }>(sees && at !== 'requests' ? withQuery('/delivery-requests', { branchId: s.branchId }) : null, 60);
  // What was sent before the business switched it off still waits for an answer.
  const asks = sees && ((s.branding.switches.clientPages && s.branding.switches.clientRequests) || at === 'requests' || !!data?.total);
  if (!cash && !asks && !pay && !ends) return null;
  return <div className="mb-4"><Tabs value={at} onChange={(to) => router.push(TABS[to])} items={[{ value: 'deliveries', label: 'Deliveries' }, ...(asks ? [{ value: 'requests' as const, label: 'Requests', count: data?.total || undefined }] : []), ...(cash ? [{ value: 'cash' as const, label: 'Cash' }] : []), ...(pay ? [{ value: 'pay' as const, label: 'Rider pay' }] : []), ...(ends ? [{ value: 'close' as const, label: 'Close the day' }] : [])]} /></div>;
}

/** On a delivery: what is collected at the door, and where that money is now. */
export function DoorMoney({ shipment: x }: { shipment: FullShipment }) {
  const s = useSession();
  const may = useCashRights();
  const goods = x.collectGoods ?? 0, fee = x.feeFrom === 'receiver' ? (x.charge ?? 0) : 0, expected = Math.round((goods + fee) * 100) / 100;
  const has = s.can('private.prices') && expected > 0;
  const { data, error, reload } = useGet<{ data: Collection[] }>(has && may.view && x.status === 'delivered' ? `/cash/collections?shipmentId=${x.id}` : null);
  const [open, setOpen] = useState<'correct' | 'bank' | null>(null);
  if (!has) return null;
  const c = data?.data[0], cash = (n: number) => exactMoney(n, c?.currency ?? s.branding.currency);
  const early = c?.status === 'driver';
  const done = () => { setOpen(null); reload(); };
  return (
    <Panel title="Money at the door" action={c ? <MoneyBadge money={c} /> : x.status !== 'delivered' && <Badge>To collect</Badge>}>
      {error && <Notice>{error}</Notice>}
      <Facts>
        <Fact label="To collect">{cash(c?.expected ?? expected)}</Fact>
        <Fact label="Collected">{c && c.collected !== null && `${cash(c.collected)}${c.collected ? (c.method === 'transfer' ? ' by transfer' : ' in cash') : ''}`}</Fact>
        <Fact label="For the goods">{!c && goods > 0 && cash(goods)}</Fact>
        <Fact label="Delivery paid by">{x.feeFrom && x.charge ? `${payerWords(x.feeFrom, s.branding.switches.clients)} (${cash(x.charge)})` : null}</Fact>
        <Fact label="You keep">{s.branding.switches.clients && c && c.feeKept !== null && cash(c.feeKept)}</Fact>
        <Fact label="For the client">{c && c.forClient !== null && c.forClient > 0 && cash(c.forClient)}</Fact>
        <Fact label="Collected by">{c?.who}</Fact>
        <Fact label="Counted as">{c?.handoverId && <TextLink href={`/today/cash/${c.handoverId}`}>{c.handover}</TextLink>}</Fact>
        <Fact label="Paid to the client as">{c?.payoutId && <TextLink href={`/today/cash/payments/${c.payoutId}`}>{c.payout}</TextLink>}</Fact>
      </Facts>
      {c?.note && <p className="mt-4 text-sm text-muted">{c.note}</p>}
      {early && (may.forgive || (may.confirm && c.method === 'transfer')) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {may.confirm && c.method === 'transfer' && <Button size="sm" variant="secondary" onClick={() => setOpen('bank')}>Look in the bank</Button>}
          {may.forgive && <Button size="sm" variant="ghost" onClick={() => setOpen('correct')}>Put the amount right</Button>}
        </div>
      )}
      {c && open === 'correct' && <CorrectDialog money={c} onClose={() => setOpen(null)} onDone={done} />}
      {c && open === 'bank' && <TransferDialog money={c} onClose={() => setOpen(null)} onDone={done} />}
    </Panel>
  );
}

export function DriverCash({ id, name }: { id: string; name: string }) {
  const s = useSession();
  const may = useCashRights();
  const router = useRouter();
  const { data } = useGet<{ data: Collection[] }>(may.view ? `/cash/collections?show=driver&driverId=${id}&limit=300` : null);
  if (!may.view) return null;
  const held = Math.round((data?.data ?? []).reduce((n, c) => n + (c.collected ?? 0) * 100, 0)) / 100;
  return (
    <RelatedList<CashHandover>
      title={held ? `Holds ${exactMoney(held, s.branding.currency)} in cash` : 'Cash given in'} path="/cash/handovers" filters={{ driverId: id }} empty={held ? 'Nothing was given in yet.' : 'They hold no cash, and gave none in yet.'}
      row={(h) => ({ href: `/today/cash/${h.id}`, title: h.number, note: day(h.at.slice(0, 10)), badge: <HandoverBadge handover={h} />, value: h.counted === null ? undefined : exactMoney(h.counted, h.currency) })}
      action={may.receive && held > 0 && <Button size="sm" variant="secondary" icon={<HandCoins className="h-3.5 w-3.5" />} onClick={() => router.push(`/today/cash/give-in?${new URLSearchParams({ driver: id, name })}`)}>Take the cash</Button>}
    />
  );
}

export function ClientCash({ id }: { id: string }) {
  const may = useCashRights();
  const { data, reload } = useGet<{ data: Client[] }>(may.view ? `/cash/clients?customerPartnerId=${id}` : null);
  const [paying, setPaying] = useState(false);
  const [version, setVersion] = useState(0);
  if (!may.view) return null;
  const c = data?.data[0];
  const parts = c && [c.ready > 0 && `${exactMoney(c.ready, c.currency)} is ready for them`, c.coming > 0 && `${exactMoney(c.coming, c.currency)} is on its way to the office`].filter(Boolean).join(', ');
  return (
    <>
      {parts && <Notice tone="info" title="Money collected for them">{parts}.</Notice>}
      <RelatedList<Payout>
        key={version} title="Collected money paid to them" path="/cash/payouts" filters={{ customerPartnerId: id }} empty="Nothing was paid to them yet."
        row={(o) => ({ href: `/today/cash/payments/${o.id}`, title: o.number, note: day(o.paidOn), badge: o.reversedAt ? <Badge>Taken back</Badge> : undefined, value: exactMoney(o.amount, o.currency) })}
        action={may.payout && !!c && c.ready > 0 && <Button size="sm" variant="secondary" icon={<HandCoins className="h-3.5 w-3.5" />} onClick={() => setPaying(true)}>Pay them</Button>}
      />
      {paying && c && <PayClientDialog client={c} onClose={() => setPaying(false)} onDone={() => { setPaying(false); setVersion(version + 1); reload(); }} />}
    </>
  );
}
