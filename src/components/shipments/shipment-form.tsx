/** Plan a shipment from a confirmed order, or edit a draft. What is left blank on a new one is taken from the order. */
'use client';
import { useEffect, useState } from 'react';
import { FullOrder, Named, period } from '@/components/orders/types';
import { Fact, Facts, FormPage, FormSection, Input, Notice, Option, Panel, SearchSelect, Segmented, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { addressLine, fromLocalInput, num, toLocalInput, words } from '@/lib/format';
import { text, useForm, useRecords, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { FullShipment } from './types';

export function ShipmentForm({ shipment: x, orderId, onClose, onSaved }: { shipment?: FullShipment; orderId?: string; onClose: () => void; onSaved: (shipment: FullShipment) => void }) {
  const s = useSession();
  const toast = useToast();
  const zone = s.branding.timezone;
  const { busy, error, run } = useSave();
  const [picked, setPicked] = useState<Option | null>(null);
  const [order, setOrder] = useState<FullOrder>();
  const [loadError, setLoadError] = useState('');
  const { f, set, bind, dirty } = useForm({
    choose: 'all' as 'all' | 'some',
    quantities: {} as Record<string, string>, // only the ones typed
    receiverName: x?.receiverName ?? '',
    receiverPhone: x?.receiverPhone ?? '',
    receiverEmail: x?.receiverEmail ?? '',
    plannedDispatchAt: x?.plannedDispatchAt ? toLocalInput(x.plannedDispatchAt, zone) : '',
    expectedDeliveryFrom: x?.expectedDeliveryFrom ?? '',
    expectedDeliveryTo: x?.expectedDeliveryTo ?? '',
    note: x?.note ?? '',
  });

  // The order's lines: to choose from, and to edit the quantities of a draft.
  const wanted = picked?.id ?? orderId ?? (s.can('orders.view') ? x?.orderId : null);
  useEffect(() => {
    if (!wanted) return;
    let current = true;
    api<FullOrder>(`/orders/${wanted}`).then((o) => current && setOrder(o), (e) => current && setLoadError(e.message));
    return () => {
      current = false;
    };
  }, [wanted]);
  const o = order?.id === wanted ? order : undefined;
  const products = useRecords<Named>('/products', s.can('products.view') ? (o?.lines ?? []).map((l) => l.productId) : []);
  const locations = useRecords<Named>('/locations', s.moduleOn('locations') && s.can('locations.view') ? (o?.lines ?? []).map((l) => l.shipFromLocationId) : []);
  const quantity = (id: string, left: number) => f.quantities[id] ?? String(x ? (x.lines.find((l) => l.orderLineId === id)?.quantityPlanned ?? 0) : left);
  const choosing = !!o && (x ? true : f.choose === 'some');

  const save = () =>
    run(async () => {
      const lines = o?.lines.map((l) => ({ sourceLineId: l.id, quantity: Number(quantity(l.id, l.quantity - l.quantityShipped)) })).filter((l) => l.quantity > 0);
      const sendLines = choosing && (!x || Object.keys(f.quantities).length > 0);
      if (sendLines && !lines?.length) throw new Error('Enter a quantity for at least one product.');
      const body = {
        ...(!x && { orderId: wanted }),
        ...(sendLines && { lines }),
        receiverName: text(f.receiverName),
        receiverPhone: text(f.receiverPhone),
        receiverEmail: text(f.receiverEmail),
        plannedDispatchAt: f.plannedDispatchAt ? fromLocalInput(f.plannedDispatchAt, zone) : null,
        expectedDeliveryFrom: text(f.expectedDeliveryFrom),
        expectedDeliveryTo: text(f.expectedDeliveryTo),
        note: text(f.note),
      };
      const saved = await api<FullShipment>(x ? `/shipments/${x.id}` : '/shipments', { method: x ? 'PATCH' : 'POST', body });
      toast(x ? `${saved.number} saved.` : `${saved.number} created. Assign a driver next.`);
      onSaved(saved);
    });

  const summary = o && (
    <Panel title={`From ${o.number}`}>
      <div className="space-y-4">
        <Facts>
          <Fact label="Deliver to">{addressLine(o.deliveryAddress)}</Fact>
          <Fact label="Expected delivery">{period(o)}</Fact>
          <Fact label="Contact">{[o.deliveryContactName, o.deliveryContactPhone].filter(Boolean).join(' · ')}</Fact>
          <Fact label="Order note">{o.note}</Fact>
        </Facts>
        <ul className="space-y-2 border-t border-line pt-4 text-sm">
          {o.lines.map((l) => (
            <li key={l.id} className="flex justify-between gap-3">
              <span className="min-w-0 break-words text-muted">{products[l.productId]?.name ?? `Line ${l.lineNumber}`}</span>
              <span className="shrink-0 tabular-nums text-fg">{num(l.quantity - l.quantityShipped)} of {num(l.quantity)} left</span>
            </li>
          ))}
        </ul>
        {!x && <p className="text-xs text-muted">Next, you choose the driver and vehicle.</p>}
      </div>
    </Panel>
  );

  return (
    <FormPage summary={summary} back={{ href: '/shipments', label: 'Shipments' }} title={x ? `Edit ${x.number}` : 'New shipment'} submitLabel={x ? 'Save' : 'Create shipment'} onClose={onClose} onSubmit={save} busy={busy} error={error || loadError} dirty={dirty || !!picked}>
      <FormSection title="What to send">
      {!x && (
        <SearchSelect
          label="Order"
          required
          placeholder="Search confirmed orders by number"
          value={picked ?? (o ? { id: o.id, label: o.number } : null)}
          onChange={(p) => { setPicked(p); setLoadError(''); set({ quantities: {} }); }}
          url={(q) => `/orders?limit=50${s.branchId ? `&branchId=${s.branchId}` : ''}&q=${q}`}
          toOption={(r) => ({ id: r.id, label: r.number, note: [words(r.status), r.deliveryContactName].filter(Boolean).join(' · ') })}
        />
      )}
      {!x && o && !['confirmed', 'processing', 'partially_fulfilled'].includes(o.status) && <Notice tone="warn">{o.number} is {words(o.status).toLowerCase()}. Only confirmed orders can be shipped.</Notice>}
      {!x && o && <Segmented label="What to ship" value={f.choose} onChange={(choose) => set({ choose })} items={[{ value: 'all', label: 'Everything left' }, { value: 'some', label: 'Choose quantities' }]} />}
      {choosing && (
        <ul className="space-y-3">
          {o.lines.map((l) => {
            const left = l.quantity - l.quantityShipped;
            const name = products[l.productId]?.name ?? `Line ${l.lineNumber}`;
            return (
              <li key={l.id} className="flex items-center justify-between gap-3 rounded-ctl border border-line p-3">
                <p className="min-w-0 text-sm font-medium text-fg">{name}<span className="block text-xs font-normal text-muted">{num(left)} {products[l.productId]?.unitCode} not yet sent{l.shipFromLocationId && locations[l.shipFromLocationId] && ` · from ${locations[l.shipFromLocationId]!.name}`}</span></p>
                <div className="w-28 shrink-0"><Input aria-label={`Quantity: ${name}`} type="number" required min={0} max={left} step="0.001" value={quantity(l.id, left)} onChange={(e) => set({ quantities: { ...f.quantities, [l.id]: e.target.value } })} /></div>
              </li>
            );
          })}
        </ul>
      )}
      </FormSection>
      <FormSection title="Receiver" hint={x ? undefined : 'Left blank, this is taken from the order.'}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Receiver" maxLength={150} placeholder={o?.deliveryContactName ?? ''} {...bind('receiverName')} />
        <Input label="Receiver phone" type="tel" maxLength={20} help="The delivery code is sent here" placeholder={o?.deliveryContactPhone ?? ''} {...bind('receiverPhone')} />
      </div>
      <Input label="Receiver email" type="email" maxLength={254} {...bind('receiverEmail')} />
      </FormSection>
      <FormSection title="Dates" hint={x ? undefined : 'Left blank, the delivery dates are taken from the order.'}>
      <Input label="Planned to leave" type="datetime-local" {...bind('plannedDispatchAt')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Deliver from" type="date" {...bind('expectedDeliveryFrom')} />
        <Input label="Deliver by" type="date" min={f.expectedDeliveryFrom || undefined} {...bind('expectedDeliveryTo')} />
      </div>
      </FormSection>
      <FormSection title="Note">
        <Textarea aria-label="Note" maxLength={1000} {...bind('note')} />
      </FormSection>
    </FormPage>
  );
}
