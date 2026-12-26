/** One delivery's page: where it goes, who carries it, what's on it, proof and history, and its next step. */
'use client';
import { DoorMoney } from '@/components/cash/panels';
import { DeliveryInvoices } from '@/components/invoices/panels';
import { MoreHorizontal } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Fact, Facts, Menu, MenuItem, Notice, Panel, RecordPage, Steps, TextLink, Timeline } from '@/components/ui';
import { api } from '@/lib/api';
import { addressLine, isHidden, num, when, words } from '@/lib/format';
import { useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';
import { CustomerAnswer } from './customer-answer';
import { CustomerUpdates } from './customer-updates';
import { DeliveryForm } from './delivery-form';
import { Proof } from './proof';
import { Action, actionsFor, ActionDialog, LABELS } from './shipment-actions';
import { statusWords, FullShipment, period, ShipmentReason } from './types';
import { WhoHasIt } from './who-has-it';
import { WhereItIs } from './where-it-is';

export function ShipmentDetail({ id }: { id: string }) {
  const s = useSession();
  const [editing, setEditing] = useState(false);
  const [x, setShipment] = useState<FullShipment>();
  const [loadError, setLoadError] = useState('');
  const [reasons, setReasons] = useState<ShipmentReason[]>([]);
  const [action, setAction] = useState<Action | null>(null);
  const [version, setVersion] = useState(0);
  const load = useCallback(() => api(`/shipments/${id}`).then(setShipment, (e) => setLoadError(e.message)), [id]);
  useEffect(() => {
    load();
    api('/shipment-reasons?kind=delay').then(setReasons, () => null);
  }, [load]);

  const drivers = useRecords<{ id: string; fullName: string; phone: string }>('/drivers', s.can('drivers.view') ? [x?.driverId] : []);
  const vehicles = useRecords<{ id: string; registrationNumber: string }>('/vehicles', s.can('vehicles.view') ? [x?.vehicleId] : []);
  const routes = useRecords<{ id: string; number: string }>('/routes', [x?.routeId]);
  const route = x?.routeId ? routes[x.routeId] : null;
  const driver = x?.driverId ? drivers[x.driverId] : null;
  const customers = useRecords<{ id: string; name: string }>('/partners', s.can('partners.view') ? [x?.customerPartnerId] : []);
  const customer = x?.customerPartnerId ? customers[x.customerPartnerId] : null;

  const can = { assign: s.can('shipments.assign'), dispatch: s.can('shipments.dispatch'), deliver: s.can('shipments.deliver'), cancel: s.can('shipments.cancel'), links: s.can('pod.record'), code: s.branding.deliveryCode, noCode: s.can('pod.nocode') };
  const { main, more } = x ? actionsFor(x, can) : { main: undefined, more: [] };
  const rows = (x?.lines ?? []).map((l) => ({ id: l.id, label: l.description ?? `Item ${l.lineNumber}`, expected: l.quantityLoaded ?? l.quantityPlanned }));
  const delay = reasons.find((r) => r.id === x?.delayReasonId)?.name;

  if (x && editing) return <DeliveryForm delivery={x} customer={customer?.name} onClose={() => setEditing(false)} onSaved={(saved) => { setShipment(saved); setEditing(false); }} />;
  return (
    <>
      <RecordPage
        back={{ href: '/shipments', label: 'All deliveries' }}
        title={x?.number ?? 'Delivery'}
        badge={x && <><Badge status={x.status}>{statusWords(x.status)}</Badge>{(x.late || x.onTime === false) && <Badge status="late">Late</Badge>}</>}
        error={loadError}
        loading={!x}
        actions={
          <>
            {more.length > 0 && (
              <Menu trigger={() => <Button variant="secondary" icon={<MoreHorizontal className="h-4 w-4" />}>More</Button>}>
                {more.map((a) => <MenuItem key={a} danger={a === 'cancel' || a === 'fail'} onClick={() => setAction(a)}>{LABELS[a]}</MenuItem>)}
              </Menu>
            )}
            {x && (x.status === 'draft' || ['assigned', 'ready'].includes(x.status)) && s.can('shipments.manage') && <Button variant="secondary" onClick={() => setEditing(true)}>Edit</Button>}
            {main && <Button onClick={() => setAction(main)}>{LABELS[main]}</Button>}
          </>
        }
        steps={x && x.status !== 'cancelled' && <ShipmentSteps shipment={x} zone={s.branding.timezone} />}
        side={x && (
          <Panel title="History">
            <Timeline items={x.events.map((e) => ({ id: e.id, status: e.toStatus, label: statusWords(e.toStatus), at: when(e.occurredAt, s.branding.timezone), note: [e.note, e.actorType === 'delivery_link' && 'Through a delivery link'].filter(Boolean).join(' · ') }))} />
          </Panel>
        )}
      >
        {x && (
          <>
            {(x.late || x.onTime === false) && (x.delayReasonId ? <Notice tone="warn" title={`Late: ${delay ?? 'reason recorded'}`}>{x.delayNote}</Notice> : <Notice tone="warn">This delivery is late and has no reason yet.</Notice>)}
            <CustomerAnswer shipment={x} onSaved={setShipment} />
            <WhoHasIt key={`who-${x.status}`} id={x.id} version={version} />
            <Panel title="Details">
              <Facts>
                {customer && <Fact label="Client"><TextLink href={`/customers/${customer.id}`}>{customer.name}</TextLink></Fact>}
                {x.pickupAddress && <Fact label="Pick up from">{addressLine(x.pickupAddress)}</Fact>}
                <Fact label="Expected delivery">{period(x)}</Fact>
                <Fact label="Going to">{x.destinationAddress ? addressLine(x.destinationAddress) : '—'}</Fact>
                <Fact label="Receiver">{[x.receiverName, x.receiverPhone, x.receiverEmail].filter(Boolean).join(' · ') || '—'}</Fact>
                {x.provision === 'external' ? (
                  <>
                    {x.truckDriver && <Fact label="Carried by">{x.truckDriver}{x.truckDriverPhone && <> · {isHidden(x.truckDriverPhone) ? x.truckDriverPhone : <TextLink href={`tel:${x.truckDriverPhone}`}>{x.truckDriverPhone}</TextLink>}</>}{x.truckDriverEmail && ` · ${x.truckDriverEmail}`}</Fact>}
                    {(x.truckPlate || x.truckType) && <Fact label="Their vehicle">{[x.truckPlate, x.truckType && words(x.truckType)].filter(Boolean).join(' · ')}</Fact>}
                    {(x.providerName !== x.truckDriver || x.providerContact || x.providerReference) && <Fact label="Company or owner">{[x.providerName, x.providerContact, x.providerReference].filter(Boolean).join(' · ')}</Fact>}
                  </>
                ) : (
                  <>
                    <Fact label="Rider">{driver ? <><TextLink href={`/drivers/${driver.id}`}>{driver.fullName}</TextLink> · <TextLink href={`tel:${driver.phone}`}>{driver.phone}</TextLink></> : x.driverId ? 'Assigned' : 'Not assigned'}</Fact>
                    <Fact label="Vehicle">{!x.vehicleId ? 'Not assigned' : vehicles[x.vehicleId] ? <TextLink href={`/vehicles/${x.vehicleId}`}>{vehicles[x.vehicleId]!.registrationNumber}</TextLink> : 'Assigned'}</Fact>
                  </>
                )}
                {route && <Fact label="Route"><TextLink href={`/routes/${route.id}`}>{route.number}</TextLink></Fact>}
                {x.plannedDispatchAt && <Fact label="Planned to leave">{when(x.plannedDispatchAt, s.branding.timezone)}</Fact>}
                {x.note && <Fact label="Note">{x.note}</Fact>}
              </Facts>
            </Panel>
            {!['cancelled', 'returned'].includes(x.status) && <DoorMoney key={`money-${x.status}`} shipment={x} />}
            <DeliveryInvoices key={`invoice-${x.status}-${version}`} shipment={x} />
            {['assigned', 'ready', 'dispatched', 'in_transit', 'delivery_failed'].includes(x.status) && <WhereItIs key={`where-${x.status}`} shipment={x} driver={driver ? { name: driver.fullName, phone: driver.phone } : { name: x.truckDriver, phone: x.truckDriverPhone }} onLink={can.links ? () => setAction('driverLink') : undefined} version={version} />}
            <Panel title="Items">
              <ul className="divide-y divide-line text-sm">
                {x.lines.map((l) => (
                  <li key={l.id} className="flex justify-between gap-3 py-3">
                    <span className="min-w-0 text-fg">
                      {l.description}
                      {l.quantityLoaded != null && <span className="block text-xs text-muted">{num(l.quantityLoaded)} loaded{l.quantityDelivered != null && ` · ${num(l.quantityDelivered)} delivered`}</span>}
                    </span>
                    <span className="shrink-0 tabular-nums text-fg">{num(l.quantityPlanned)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
            {x.status !== 'cancelled' && <CustomerUpdates key={`told-${x.status}`} shipmentId={x.id} status={x.status} />}
            {!['draft', 'cancelled'].includes(x.status) && <Proof key={x.status} shipmentId={x.id} rows={rows} canCorrect={s.can('pod.correct')} />}
          </>
        )}
      </RecordPage>
      {x && action && <ActionDialog action={action} shipment={x} rows={rows} delayReasons={reasons} onClose={() => { setAction(null); setVersion(version + 1); }} onDone={() => { setAction(null); setVersion(version + 1); load(); }} />}
    </>
  );
}

/** Which of the four stages each status belongs to. */
const STAGE: Record<string, number> = { draft: 0, assigned: 1, ready: 1, dispatched: 2, in_transit: 2, delivered: 3, delivery_failed: 3, returned: 3 };

function ShipmentSteps({ shipment: x, zone }: { shipment: FullShipment; zone?: string }) {
  const current = STAGE[x.status];
  const failed = ['delivery_failed', 'returned'].includes(x.status);
  return (
    <Steps
      label="Delivery progress"
      current={current}
      finished={x.status === 'delivered'}
      failed={failed}
      items={['draft', 'assigned', 'dispatched', 'delivered'].map((stage, i) => {
        const shown = i === current ? x.status : stage;
        const at = i <= current ? x.events.findLast((e) => e.toStatus === shown)?.occurredAt : undefined;
        return { label: statusWords(shown), at: at && when(at, zone) };
      })}
    />
  );
}
