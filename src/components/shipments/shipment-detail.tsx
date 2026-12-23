/** One shipment in a Drawer: where it goes, who carries it, what's on it, proof and history, and its next step. */
'use client';
import { MoreHorizontal } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { period } from '@/components/orders/types';
import { Badge, Button, Drawer, Fact, Facts, Menu, MenuItem, Notice, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { addressLine, num, when, words } from '@/lib/format';
import { useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Proof } from './proof';
import { Action, actionsFor, ActionDialog, LABELS } from './shipment-actions';
import { FullShipment, ShipmentReason } from './types';

type Named = { id: string; name: string; unitCode?: string };

export function ShipmentDetail({ id, onClose, onChanged, onEdit }: { id: string; onClose: () => void; onChanged: () => void; onEdit: (x: FullShipment) => void }) {
  const s = useSession();
  const [x, setShipment] = useState<FullShipment>();
  const [loadError, setLoadError] = useState('');
  const [reasons, setReasons] = useState<ShipmentReason[]>([]);
  const [action, setAction] = useState<Action | null>(null);
  const load = useCallback(() => api(`/shipments/${id}`).then(setShipment, (e) => setLoadError(e.message)), [id]);
  useEffect(() => {
    load();
    api('/shipment-reasons?kind=delay').then(setReasons, () => null);
  }, [load]);

  const seesPlaces = s.moduleOn('locations') && s.can('locations.view');
  const orders = useRecords<{ id: string; number: string }>('/orders', s.moduleOn('orders') && s.can('orders.view') ? [x?.orderId] : []);
  const products = useRecords<Named>('/products', s.can('products.view') ? (x?.lines ?? []).map((l) => l.productId) : []);
  const locations = useRecords<Named>('/locations', seesPlaces ? [x?.originLocationId, x?.destinationLocationId] : []);
  const drivers = useRecords<{ id: string; fullName: string; phone: string }>('/drivers', s.can('drivers.view') ? [x?.driverId] : []);
  const vehicles = useRecords<{ id: string; registrationNumber: string }>('/vehicles', s.can('vehicles.view') ? [x?.vehicleId] : []);
  const driver = x?.driverId ? drivers[x.driverId] : null;
  const nameOf = (productId: string, lineNumber: number) => products[productId]?.name ?? `Line ${lineNumber}`;

  const can = { manage: s.can('shipments.manage'), links: s.can('pod.record') };
  const { main, more } = x ? actionsFor(x, can) : { main: undefined, more: [] };
  const rows = (x?.lines ?? []).map((l) => ({ id: l.id, label: nameOf(l.productId, l.lineNumber), unit: products[l.productId]?.unitCode ?? '', expected: l.quantityLoaded ?? l.quantityPlanned }));
  const delay = reasons.find((r) => r.id === x?.delayReasonId)?.name;

  return (
    <>
      <Drawer
        open
        onClose={onClose}
        title={x?.number ?? 'Shipment'}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>Close</Button>
            {x?.status === 'draft' && can.manage && <Button variant="secondary" onClick={() => onEdit(x)}>Edit</Button>}
            {main && <Button onClick={() => setAction(main)}>{LABELS[main]}</Button>}
          </>
        }
      >
        {loadError && <Notice>{loadError}</Notice>}
        {!x && !loadError && [1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
        {x && (
          <>
            <div className="flex items-center justify-between gap-3">
              <span className="flex flex-wrap gap-1.5"><Badge status={x.status}>{words(x.status)}</Badge>{(x.late || x.onTime === false) && <Badge status="late">Late</Badge>}</span>
              {more.length > 0 && (
                <Menu trigger={() => <Button size="sm" variant="secondary" icon={<MoreHorizontal className="h-4 w-4" />}>More</Button>}>
                  {more.map((a) => <MenuItem key={a} danger={a === 'cancel' || a === 'fail'} onClick={() => setAction(a)}>{LABELS[a]}</MenuItem>)}
                </Menu>
              )}
            </div>
            {(x.late || x.onTime === false) && (x.delayReasonId ? <Notice tone="warn" title={`Late: ${delay ?? 'reason recorded'}`}>{x.delayNote}</Notice> : <Notice tone="warn">This shipment is late and has no reason yet.</Notice>)}
            <Facts>
              <Fact label={x.orderId ? 'Order' : 'Source'}>{x.orderId ? (orders[x.orderId]?.number ?? '—') : 'Stock transfer'}</Fact>
              <Fact label="Expected delivery">{period(x)}</Fact>
              {seesPlaces && x.originLocationId && <Fact label="Leaves from">{locations[x.originLocationId]?.name ?? '—'}</Fact>}
              <Fact label="Going to">{x.destinationAddress ? addressLine(x.destinationAddress) : ((x.destinationLocationId && locations[x.destinationLocationId]?.name) || '—')}</Fact>
              <Fact label="Receiver">{[x.receiverName, x.receiverPhone, x.receiverEmail].filter(Boolean).join(' · ') || '—'}</Fact>
              {x.provision === 'external' ? (
                <Fact label="Transport company">{[x.providerName, x.providerContact, x.providerReference].filter(Boolean).join(' · ')}</Fact>
              ) : (
                <>
                  <Fact label="Driver">{driver ? <>{driver.fullName} · <a href={`tel:${driver.phone}`} className="text-brand hover:underline">{driver.phone}</a></> : x.driverId ? 'Assigned' : 'Not assigned'}</Fact>
                  <Fact label="Vehicle">{x.vehicleId ? (vehicles[x.vehicleId]?.registrationNumber ?? 'Assigned') : 'Not assigned'}</Fact>
                </>
              )}
              {x.plannedDispatchAt && <Fact label="Planned to leave">{when(x.plannedDispatchAt, s.branding.timezone)}</Fact>}
              {x.note && <Fact label="Note">{x.note}</Fact>}
            </Facts>

            <section className="border-t border-line pt-4">
              <h3 className="mb-2 text-sm font-semibold text-fg">Products</h3>
              <ul className="divide-y divide-line text-sm">
                {x.lines.map((l) => (
                  <li key={l.id} className="flex justify-between gap-3 py-3">
                    <span className="min-w-0 text-fg">
                      {nameOf(l.productId, l.lineNumber)}
                      {l.quantityLoaded != null && <span className="block text-xs text-muted">{num(l.quantityLoaded)} loaded{l.quantityDelivered != null && ` · ${num(l.quantityDelivered)} delivered`}</span>}
                    </span>
                    <span className="shrink-0 tabular-nums text-fg">{num(l.quantityPlanned)} {products[l.productId]?.unitCode}</span>
                  </li>
                ))}
              </ul>
            </section>

            {!['draft', 'cancelled'].includes(x.status) && <Proof key={x.status} shipmentId={x.id} rows={rows} canCorrect={can.links} />}

            <section className="border-t border-line pt-4">
              <h3 className="mb-3 text-sm font-semibold text-fg">History</h3>
              <ol className="space-y-3 text-sm">
                {x.events.map((e) => (
                  <li key={e.id} className="flex items-start justify-between gap-3">
                    <div><Badge status={e.toStatus}>{words(e.toStatus)}</Badge>{(e.note || e.actorType === 'delivery_link') && <p className="mt-1 text-xs text-muted">{[e.note, e.actorType === 'delivery_link' && 'Through a delivery link'].filter(Boolean).join(' · ')}</p>}</div>
                    <span className="shrink-0 text-xs text-muted">{when(e.occurredAt, s.branding.timezone)}</span>
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}
      </Drawer>
      {x && action && <ActionDialog action={action} shipment={x} rows={rows} delayReasons={reasons} onClose={() => setAction(null)} onDone={() => { setAction(null); load(); onChanged(); }} />}
    </>
  );
}
