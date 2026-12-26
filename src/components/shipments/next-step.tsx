/** Take a delivery's next step from a list, without opening its page. */
'use client';
import { useEffect, useState } from 'react';
import { Dialog, Notice, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { Action, ActionDialog, actionsFor } from './shipment-actions';
import { Delivery, FullShipment, ShipmentReason } from './types';

export function useNextStep(proofRequired?: boolean) {
  const s = useSession();
  const [open, setOpen] = useState<{ id: string; action: Action } | null>(null);
  const stepOf = (d: Delivery): Action | undefined => {
    const at = (p: string) => s.canAt(p, d.branchId);
    const can = { assign: at('shipments.dispatch'), dispatch: at('shipments.dispatch'), deliver: at('shipments.dispatch'), cancel: false, links: at('shipments.dispatch'), receivers: s.branding.tellReceivers, code: s.branding.deliveryCode, noCode: at('pod.nocode') };
    const { main, more } = actionsFor({ ...d, onTime: null }, can);
    // Without proof, saying it arrived is the quicker way.
    return main === 'receiverLink' && proofRequired === false && more.includes('deliver') ? 'deliver' : main;
  };
  const take = (d: Delivery, action: Action) => setOpen({ id: d.id, action });
  return { stepOf, take, open, close: () => setOpen(null) };
}

export function NextStepDialog({ id, action, onClose, onDone }: { id: string; action: Action; onClose: () => void; onDone: () => void }) {
  const [got, setGot] = useState<{ x: FullShipment; reasons: ShipmentReason[] }>();
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    Promise.all([api<FullShipment>(`/shipments/${id}`), api<ShipmentReason[]>('/shipment-reasons?kind=delay')]).then(([x, reasons]) => current && setGot({ x, reasons }), (e) => current && setError(e.message));
    return () => { current = false; };
  }, [id]);
  if (!got) return <Dialog open onClose={onClose} title="One moment">{error ? <Notice>{error}</Notice> : <Skeleton className="h-24 w-full" />}</Dialog>;
  const rows = got.x.lines.map((l) => ({ id: l.id, label: l.description ?? `Item ${l.lineNumber}`, expected: l.quantityLoaded ?? l.quantityPlanned }));
  return <ActionDialog action={action} shipment={got.x} rows={rows} delayReasons={got.reasons} onClose={onClose} onDone={onDone} />;
}
