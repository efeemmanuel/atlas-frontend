/** One transfer's page: where it goes, what's on it, its handovers, and its next step. */
'use client';
import { MoreHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { RelatedPlans } from '@/components/processes/plan-parts';
import { RelatedHandovers } from '@/components/handovers/related-handovers';
import { toProduct } from '@/components/stock/pickers';
import { Badge, Button, Fact, Facts, Menu, MenuItem, Notice, Panel, RecordPage, Steps, TextLink } from '@/components/ui';
import { api } from '@/lib/api';
import { day, num, when, words } from '@/lib/format';
import { useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Action, TransferAction } from './transfer-actions';
import { TransferForm } from './transfer-form';
import { FullTransfer, useCanWriteTransfers } from './types';

type Named = { id: string; name: string };
const STAGES = ['draft', 'confirmed', 'dispatched', 'received'] as const;

export function TransferDetail({ id }: { id: string }) {
  const s = useSession();
  const canWrite = useCanWriteTransfers();
  const [t, setTransfer] = useState<FullTransfer>();
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  useEffect(() => {
    api(`/transfers/${id}`).then(setTransfer, (e) => setLoadError(e.message));
  }, [id]);

  const seesShipments = s.moduleOn('shipments') && s.can('shipments.view');
  const products = useRecords<Named & { unitCode: string }>('/products', s.can('products.view') ? (t?.lines ?? []).map((l) => l.productId) : []);
  const locations = useRecords<Named>('/locations', s.can('locations.view') ? [t?.sourceLocationId, t?.destinationLocationId] : []);
  const shipments = useRecords<{ id: string; number: string }>('/shipments', seesShipments ? [t?.shipmentId] : []);
  const place = (locationId: string) => locations[locationId]?.name;

  const { checks } = s.branding;
  // The sending side plans and dispatches; only the receiving side can receive.
  const plans = !!t && s.canAt('transfers.create', t.sourceBranchId);
  const confirms = !!t && s.canAt('transfers.confirm', t.sourceBranchId);
  const cancels = !!t && s.canAt('transfers.cancel', t.sourceBranchId);
  const dispatches = !!t && !t.shipmentId && s.canAt(checks.transferDispatch ? 'handovers.make' : 'transfers.dispatch', t.sourceBranchId);
  const receives = !!t && s.canAt(checks.transferReceive ? 'handovers.make' : 'transfers.receive', t.destinationBranchId);
  const ships = !!t && !t.shipmentId && s.moduleOn('shipments') && s.canAt('shipments.manage', t.sourceBranchId);
  const ready = !!t && t.sourceLocationId in locations && t.destinationLocationId in locations && t.lines.every((l) => products[l.productId]);
  const rows = (t?.lines ?? []).map((l) => ({ id: l.id, label: `${products[l.productId]?.name ?? `Line ${l.lineNumber}`}${l.batchNumber ? ` (${l.batchNumber})` : ''}`, unit: products[l.productId]?.unitCode ?? '', expected: l.quantityDispatched ?? l.quantityRequested }));

  const main: [Action, string] | undefined =
    t?.status === 'draft' && confirms ? ['confirm', 'Confirm transfer']
    : t?.status === 'confirmed' && dispatches ? ['dispatch', checks.transferDispatch ? 'Count and dispatch' : 'Dispatch']
    : t?.status === 'dispatched' && receives ? ['receive', checks.transferReceive ? 'Count and receive' : 'Receive']
    : undefined;
  const canCancel = cancels && (t.status === 'draft' || t.status === 'confirmed');
  const canShip = ships && t.status === 'confirmed';

  if (t && editing)
    return (
      <TransferForm
        transfer={t}
        products={Object.fromEntries(t.lines.map((l) => [l.productId, toProduct(products[l.productId])]))}
        from={{ id: t.sourceLocationId, label: place(t.sourceLocationId) ?? 'Current warehouse' }}
        to={{ id: t.destinationLocationId, label: place(t.destinationLocationId) ?? 'Current warehouse' }}
        onClose={() => setEditing(false)}
        onSaved={(saved) => { setTransfer(saved); setEditing(false); }}
      />
    );
  return (
    <>
      <RecordPage
        back={{ href: '/transfers', label: 'Transfers' }}
        title={t?.number ?? 'Transfer'}
        badge={t && <Badge status={t.status}>{words(t.status)}</Badge>}
        error={loadError}
        loading={!t}
        steps={t && t.status !== 'cancelled' && (
          <Steps label="Transfer progress" current={STAGES.indexOf(t.status)} finished={t.status === 'received'} items={STAGES.map((k) => {
            const at = { draft: t.createdAt, confirmed: t.confirmedAt, dispatched: t.dispatchedAt, received: t.receivedAt }[k];
            return { label: words(k), at: at ? when(at, s.branding.timezone) : undefined };
          })} />
        )}
        actions={
          <>
            {(canCancel || canShip) && (
              <Menu trigger={() => <Button variant="secondary" icon={<MoreHorizontal className="h-4 w-4" />}>More</Button>}>
                {canShip && <MenuItem onClick={() => setAction('ship')}>Send by shipment</MenuItem>}
                {canCancel && <MenuItem danger onClick={() => setAction('cancel')}>Cancel transfer</MenuItem>}
              </Menu>
            )}
            {t?.status === 'draft' && plans && canWrite && <Button variant="secondary" disabled={!ready} onClick={() => setEditing(true)}>Edit</Button>}
            {main && <Button onClick={() => setAction(main[0])}>{main[1]}</Button>}
          </>
        }
      >
        {t && (
          <>
            {t.status === 'draft' && <Notice tone="info">No stock is set aside yet. Confirm the transfer to reserve it.</Notice>}
            {t.status === 'confirmed' && t.shipmentId && <Notice tone="info">This travels on a shipment, so it is dispatched from there.</Notice>}
            {t.cancelReason && <Notice tone="neutral" title="Cancelled">{t.cancelReason}</Notice>}
            <Panel title="Details">
              <Facts>
                <Fact label="From">{place(t.sourceLocationId)}</Fact>
                <Fact label="To">{place(t.destinationLocationId)}</Fact>
                <Fact label="Expected to arrive">{t.expectedArrivalAt && day(t.expectedArrivalAt)}</Fact>
                <Fact label="Shipment">{t.shipmentId && shipments[t.shipmentId] ? <TextLink href={`/shipments/${t.shipmentId}`}>{shipments[t.shipmentId]!.number}</TextLink> : null}</Fact>
                <Fact label="Note">{t.note}</Fact>
              </Facts>
            </Panel>
            <Panel title="Products">
              <ul className="divide-y divide-line text-sm">
                {t.lines.map((l) => (
                  <li key={l.id} className="flex justify-between gap-3 py-3">
                    <span className="min-w-0 text-fg">
                      {products[l.productId]?.name ?? `Line ${l.lineNumber}`}
                      {l.batchNumber && <span className="block text-xs text-muted">Batch {l.batchNumber}{l.batchExpiresAt && ` · expires ${day(l.batchExpiresAt)}`}</span>}
                      {l.batchOverrideReason && <span className="block text-xs text-muted">Not the first to expire: {l.batchOverrideReason}</span>}
                      {l.quantityDispatched != null && <span className="block text-xs text-muted">{num(l.quantityDispatched)} sent{l.quantityReceived != null && ` · ${num(l.quantityReceived)} received`}</span>}
                      {l.shortfallReason && <span className="block text-xs text-warn">{num((l.quantityDispatched ?? 0) - (l.quantityReceived ?? 0))} missing: {l.shortfallReason}</span>}
                    </span>
                    <span className="shrink-0 tabular-nums text-fg">{num(l.quantityRequested)} {products[l.productId]?.unitCode}</span>
                  </li>
                ))}
              </ul>
            </Panel>
            <RelatedPlans type="transfer" id={t.id} label={t.number} ended={['received', 'cancelled'].includes(t.status)} />
            {(checks.transferDispatch || checks.transferReceive) && ['confirmed', 'dispatched', 'received'].includes(t.status) && <RelatedHandovers sourceId={t.id} />}
          </>
        )}
      </RecordPage>
      {t && action && <TransferAction action={action} transfer={t} rows={rows} onClose={() => setAction(null)} onDone={(next) => { setTransfer(next); setAction(null); }} />}
    </>
  );
}
