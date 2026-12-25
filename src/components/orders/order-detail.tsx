/** One order's page: customer, delivery, lines, history. Drafts can be confirmed and edited; open orders cancelled. */
'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Badge, Button, Confirm, Dialog, Fact, Facts, Notice, Panel, RecordPage, Steps, Textarea, TextLink, Timeline, useToast } from '@/components/ui';
import { OrderInvoices } from '@/components/invoices/panels';
import { OrderJourney } from '@/components/matching/journey';
import { RelatedPlans } from '@/components/processes/plan-parts';
import { RelatedShipments } from '@/components/related-list';
import { api } from '@/lib/api';
import { addressLine, day, exactMoney, num, when, words } from '@/lib/format';
import { useRecords, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { useCanWriteOrders } from './access';
import { DiscountNotice } from './discount-panel';
import { OrderForm } from './order-form';
import { SendOrder } from './send-order';
import { FullOrder, Named, period } from './types';

type Names = Record<string, Named | null>;

export function OrderDetail({ id }: { id: string }) {
  const s = useSession();
  const canWrite = useCanWriteOrders('orders.edit');
  const router = useRouter();
  const toast = useToast();
  const [o, setOrder] = useState<FullOrder>();
  const [loadError, setLoadError] = useState('');
  const [stock, setStock] = useState<Record<string, { available: number | null; enough: boolean }>>({});
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState<'confirm' | 'cancel' | null>(null);
  const [leaving, setLeaving] = useState<'send' | 'collect' | null>(null);
  const [reason, setReason] = useState('');
  const { busy, error, setError, run } = useSave();

  useEffect(() => {
    api(`/orders/${id}`).then(setOrder, (e) => setLoadError(e.message));
  }, [id]);

  const customers = useRecords<Named>('/partners', s.can('partners.view') ? [o?.customerPartnerId] : []);
  const products = useRecords<Named>('/products', s.can('products.view') ? (o?.lines ?? []).map((l) => l.productId) : []);
  const locations = useRecords<Named>('/locations', s.moduleOn('locations') && s.can('locations.view') ? (o?.lines ?? []).map((l) => l.shipFromLocationId) : []);

  // Before confirming, show whether each line's warehouse has enough.
  const checkStock = o?.status === 'draft' && s.moduleOn('inventory');
  useEffect(() => {
    if (!checkStock) return;
    api(`/orders/${id}/availability`).then((r) => setStock(Object.fromEntries(r.lines.map((l: any) => [l.lineId, l]))), () => null);
  }, [checkStock, id, o]); // o: editing changes the lines

  const change = (action: 'confirm' | 'cancel') =>
    run(async () => {
      setOrder(await api(`/orders/${id}/${action}`, { method: 'POST', body: action === 'cancel' ? { reason: reason.trim() } : undefined }));
      toast(`${o!.number} ${action === 'cancel' ? 'cancelled' : 'confirmed'}.`);
      setAsking(null);
    }).finally(() => {
      // A price may have changed since: then the order waits for approval, which this page has to show.
      if (action === 'confirm' && s.branding.protection.prices) api(`/orders/${id}`).then(setOrder, () => null);
    });
  const ask = (what: 'confirm' | 'cancel') => {
    setError('');
    setReason('');
    setAsking(what);
  };

  const draft = o?.status === 'draft';
  const canCancel = !!o && s.can('orders.cancel') && ['draft', 'confirmed', 'processing'].includes(o.status) && o.lines.every((l) => l.quantityDelivered === 0);
  const open = !!o && ['confirmed', 'processing', 'partially_fulfilled'].includes(o.status) && o.lines.some((l) => l.quantity > l.quantityShipped);
  const canShip = open && s.moduleOn('shipments') && s.canAt('shipments.manage', o.branchId);
  const canSend = canShip && s.canAt('shipments.assign', o.branchId);
  const fleet = s.moduleOn('fleet');
  // In a process goods leave when somebody counts them out, not here.
  const canHandOver = open && !s.moduleOn('plans') && s.canAt('orders.hand_over', o.branchId);
  const handOver = () => run(async () => {
    await api(`/orders/${id}/hand-over`, { method: 'POST' });
    setOrder(await api(`/orders/${id}`));
    toast(`${o!.number} is with the customer.`);
    setLeaving(null);
  });
  // Editing starts once every name is loaded, so the form can show them.
  const namesReady = !!o && o.lines.every((l) => l.productId in products && (!l.shipFromLocationId || !s.moduleOn('locations') || !s.can('locations.view') || l.shipFromLocationId in locations));
  const nameOf = (names: Names, key: string) => (key in names ? names[key]?.name : undefined);

  if (o && editing) return <OrderForm order={o} products={products} locations={locations} onClose={() => setEditing(false)} onSaved={(saved) => { setOrder(saved); setEditing(false); }} />;
  return (
    <>
      <RecordPage
        back={{ href: '/orders', label: 'Orders' }}
        title={o?.number ?? 'Order'}
        badge={o && <Badge status={o.status}>{words(o.status)}</Badge>}
        error={loadError}
        loading={!o}
        actions={
          <>
            {canCancel && <Button variant="ghost" onClick={() => ask('cancel')}>Cancel order</Button>}
            {draft && canWrite && <Button variant="secondary" disabled={!namesReady} onClick={() => setEditing(true)}>Edit</Button>}
            {draft && s.can('orders.confirm') && !['waiting', 'refused'].includes(o.discount?.status ?? '') && <Button onClick={() => ask('confirm')}>Confirm order</Button>}
            {canHandOver && <Button variant={canShip ? 'secondary' : 'primary'} onClick={() => { setError(''); setLeaving('collect'); }}>Collected by the customer</Button>}
            {canShip && canSend && !fleet && <Button variant="secondary" onClick={() => router.push(`/shipments/new?order=${o.id}`)}>Send a part</Button>}
            {canSend && <Button variant={fleet ? 'secondary' : 'primary'} onClick={() => setLeaving('send')}>{fleet ? 'Send with somebody else' : 'Send it'}</Button>}
            {canShip && (fleet || !canSend) && <Button onClick={() => router.push(`/shipments/new?order=${o.id}`)}>Create shipment</Button>}
          </>
        }
        steps={o && o.status !== 'cancelled' && <OrderSteps order={o} zone={s.branding.timezone} />}
        side={o && (
          <Panel title="History">
            <Timeline items={o.history.map((h) => ({ id: h.id, status: h.toStatus, label: words(h.toStatus), at: when(h.changedAt, s.branding.timezone), note: h.note }))} />
          </Panel>
        )}
      >
        {o && (
          <>
            <DiscountNotice order={o} onDone={setOrder} />
            {o.cancelReason && <Notice tone="neutral" title="Cancelled">{o.cancelReason}</Notice>}
            <Panel title="Details">
              <Facts>
                {s.can('partners.view') && <Fact label="Customer">{!nameOf(customers, o.customerPartnerId) ? null : s.moduleOn('customers') ? <TextLink href={`/customers/${o.customerPartnerId}`}>{nameOf(customers, o.customerPartnerId)}</TextLink> : nameOf(customers, o.customerPartnerId)}</Fact>}
                {s.branches.length > 1 && <Fact label="Branch">{s.branches.find((b) => b.id === o.branchId)?.name ?? '—'}</Fact>}
                <Fact label="Order date">{day(o.orderDate)}</Fact>
                <Fact label="Expected delivery">{period(o)}</Fact>
                <Fact label="Deliver to">{addressLine(o.deliveryAddress)}</Fact>
                <Fact label="Delivery contact">{[o.deliveryContactName, o.deliveryContactPhone].filter(Boolean).join(' · ') || '—'}</Fact>
                {o.customerReference && <Fact label="Customer reference">{o.customerReference}</Fact>}
                {o.note && <Fact label="Note">{o.note}</Fact>}
              </Facts>
            </Panel>
            <Panel title="Products">
              <ul className="divide-y divide-line text-sm">
                {o.lines.map((l) => {
                  const unit = products[l.productId]?.unitCode ?? '';
                  const from = l.shipFromLocationId && nameOf(locations, l.shipFromLocationId);
                  const held = checkStock ? stock[l.id] : undefined;
                  return (
                    <li key={l.id} className="flex justify-between gap-4 py-3">
                      <div className="min-w-0">
                        <p className="font-medium text-fg">{nameOf(products, l.productId) ?? `Line ${l.lineNumber}`}</p>
                        <p className="text-xs text-muted">{num(l.quantity)} {unit}{l.unitPrice != null && ` × ${exactMoney(l.unitPrice, o.currency)}`}{l.unitPrice != null && l.listPrice != null && l.unitPrice < l.listPrice && <span className="text-warn"> (price {exactMoney(l.listPrice, o.currency)})</span>}{from && ` · from ${from}`}</p>
                        {held?.available != null && <p className={`text-xs ${held.enough ? 'text-ok' : 'text-bad'}`}>{num(held.available)} {unit} available</p>}
                        {l.quantityShipped > 0 && <p className="text-xs text-muted">{num(l.quantityShipped)} shipped · {num(l.quantityDelivered)} delivered</p>}
                      </div>
                      {l.lineTotal != null && <span className="shrink-0 tabular-nums text-fg">{exactMoney(l.lineTotal, o.currency)}</span>}
                    </li>
                  );
                })}
              </ul>
              {o.total != null && <p className="flex justify-between border-t border-line pt-4 text-sm text-muted">Total <span className="text-xl font-semibold tabular-nums text-fg">{exactMoney(o.total, o.currency)}</span></p>}
            </Panel>
            {o.lines.some((l) => l.quantityShipped > 0) && <OrderJourney orderId={o.id} product={(p) => products[p]} />}
            {o.status !== 'cancelled' && <OrderInvoices orderId={o.id} ready={o.status !== 'draft'} />}
            <RelatedPlans type="order" id={o.id} label={o.number} ended={['fulfilled', 'cancelled'].includes(o.status)} />
            {o.status !== 'draft' && <RelatedShipments title="Shipments" filters={{ orderId: o.id }} empty={canShip ? 'Nothing sent yet.' : 'No shipments for this order.'} />}
          </>
        )}
      </RecordPage>

      {o && leaving === 'send' && <SendOrder order={o} onClose={() => setLeaving(null)} onSent={(shipment) => router.push(`/shipments/${shipment}`)} />}
      <Confirm open={leaving === 'collect'} onClose={() => setLeaving(null)} onConfirm={handOver} title={`${o?.number} is with the customer?`} confirmLabel="Yes, they have it" busy={busy}>
        <p>{s.moduleOn('inventory') ? 'The goods go out of your stock and the order is done.' : 'The order is done.'} This can&apos;t be undone.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
      <Confirm open={asking === 'confirm'} onClose={() => setAsking(null)} onConfirm={() => change('confirm')} title={`Confirm ${o?.number}?`} confirmLabel="Confirm order" busy={busy}>
        <p>{s.moduleOn('inventory') ? "This reserves the stock. The order can't be edited afterwards." : "The order can't be edited afterwards."}</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
      <Dialog
        open={asking === 'cancel'}
        onClose={() => setAsking(null)}
        title={`Cancel ${o?.number}?`}
        footer={<><Button variant="secondary" onClick={() => setAsking(null)}>Keep order</Button><Button variant="danger" busy={busy} onClick={() => change('cancel')}>Cancel order</Button></>}
      >
        {error && <Notice>{error}</Notice>}
        <p className="text-sm text-muted">{s.moduleOn('inventory') && !draft ? "Its reserved stock is released. This can't be undone." : "This can't be undone."}</p>
        <Textarea label="Reason" required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Dialog>
    </>
  );
}

const STAGES = ['draft', 'confirmed', 'processing', 'fulfilled'];

function OrderSteps({ order: o, zone }: { order: FullOrder; zone?: string }) {
  const partly = o.status === 'partially_fulfilled';
  const at = (stage: string) => o.history.findLast((h) => h.toStatus === stage)?.changedAt;
  return (
    <Steps
      label="Order progress"
      current={partly ? 3 : STAGES.indexOf(o.status)}
      finished={o.status === 'fulfilled'}
      items={STAGES.map((stage) => (partly && stage === 'fulfilled' ? 'partially_fulfilled' : stage)).map((stage) => ({ label: words(stage), at: at(stage) && when(at(stage)!, zone) }))}
    />
  );
}
