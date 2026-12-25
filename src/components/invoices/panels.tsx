/** Invoices on the page of an order or a customer. Shows nothing to people who can't see invoices. */
'use client';
import { HandCoins, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { FullShipment } from '@/components/shipments/types';
import { RelatedList } from '@/components/related-list';
import { Button, StatCard, StatStrip } from '@/components/ui';
import { day, exactMoney, money } from '@/lib/format';
import { PayDialog } from './pay-dialog';
import { MoneySummary, SalesBadge, SalesInvoice, useInvoiceRights } from './types';

const row = (i: SalesInvoice) => ({ href: `/invoices/${i.id}`, title: i.number, note: i.status === 'open' ? `Pay by ${day(i.dueOn)}${i.paid ? `, ${exactMoney(i.left, i.currency)} left` : ''}` : day(i.issuedOn), badge: <SalesBadge invoice={i} />, value: exactMoney(i.total, i.currency) });

export function OrderInvoices({ orderId, ready }: { orderId: string; ready: boolean }) {
  const may = useInvoiceRights();
  const router = useRouter();
  if (!may.view) return null;
  return <RelatedList<SalesInvoice> title="Invoices" path="/invoices" filters={{ orderId }} empty={ready ? 'Not invoiced yet.' : 'It can be invoiced once it is confirmed.'} row={row}
    action={may.make && ready && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => router.push(`/invoices/new?order=${orderId}`)}>Make invoice</Button>} />;
}

/** On a delivery for a customer: its invoice, or the button to make one. Not where the receiver pays for bringing it at the door. */
export function DeliveryInvoices({ shipment: x }: { shipment: FullShipment }) {
  const may = useInvoiceRights();
  const router = useRouter();
  const elsewhere = !!x.feeFrom && x.feeFrom !== 'client' && !x.waitingCharge;
  if (!may.view || x.status === 'cancelled' || elsewhere || !(x.orderId || x.customerPartnerId)) return null;
  return <RelatedList<SalesInvoice> title="Invoice" path="/invoices" filters={{ shipmentId: x.id }} empty="Not invoiced yet." row={row}
    action={may.make && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => router.push(`/invoices/new?shipment=${x.id}`)}>Make invoice</Button>} />;
}

export function CustomerMoney({ id, name }: { id: string; name: string }) {
  const may = useInvoiceRights();
  const router = useRouter();
  const { data: t, reload } = useGet<MoneySummary>(may.view ? `/invoices/owed-by/${id}` : null);
  const [paying, setPaying] = useState(false);
  const [version, setVersion] = useState(0);
  if (!may.view) return null;
  return (
    <>
      {t && (
        <StatStrip>
          <StatCard label="Owes you" value={money(t.owed, t.currency)} hint={t.open === 1 ? '1 open invoice' : `${t.open} open invoices`} />
          <StatCard label="Late" value={money(t.late, t.currency)} hint={t.lateCount ? 'Past the date' : 'Nothing late'} />
          <StatCard label="Not invoiced yet" value={money(t.toInvoice, t.currency)} hint={t.toInvoiceCount ? `${t.toInvoiceCount} delivered and waiting` : 'Everything is invoiced'} />
        </StatStrip>
      )}
      <RelatedList<SalesInvoice> key={version} title="Invoices" path="/invoices" filters={{ customerPartnerId: id }} empty="No invoices yet." row={row}
        action={<div className="flex flex-wrap gap-2">
          {may.pay && !!t?.owed && <Button size="sm" variant="secondary" icon={<HandCoins className="h-3.5 w-3.5" />} onClick={() => setPaying(true)}>Record payment</Button>}
          {may.alone && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => router.push(`/invoices/new?customer=${id}`)}>Make invoice</Button>}
        </div>} />
      {paying && <PayDialog customer={{ id, label: name }} onClose={() => setPaying(false)} onDone={() => { setPaying(false); setVersion(version + 1); reload(); }} />}
    </>
  );
}
