/** The steps a transfer can take, each with its own short form. */
'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { StartHandover } from '@/components/handovers/start-handover';
import { Quantities, QuantityRow, useQuantities } from '@/components/shipments/quantities';
import { FormDialog, Input, Notice, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { FullTransfer } from './types';

export type Action = 'confirm' | 'dispatch' | 'receive' | 'ship' | 'cancel';

interface Props {
  transfer: FullTransfer;
  rows: QuantityRow[];
  onClose: () => void;
  onDone: (t: FullTransfer) => void;
}

export function TransferAction({ action, ...p }: Props & { action: Action }) {
  const { checks } = useSession().branding;
  const { transfer: t, rows, onClose } = p;
  switch (action) {
    case 'confirm':
      return <ConfirmDialog {...p} />;
    case 'cancel':
      return <CancelDialog {...p} />;
    case 'ship':
      return <ShipDialog {...p} />;
    case 'dispatch':
      if (checks.transferDispatch) return <StartHandover stage="transfer_dispatch" source={{ transferId: t.id }} title={`Count what leaves on ${t.number}`} rows={rows.map((r) => ({ key: r.id, label: r.label, unit: r.unit }))} onClose={onClose} />;
      return <DispatchDialog {...p} />;
    case 'receive':
      if (checks.transferReceive) return <StartHandover stage="transfer_receive" source={{ transferId: t.id }} title={`Count what arrived on ${t.number}`} rows={rows.map((r) => ({ key: r.id, label: r.label, unit: r.unit, sent: r.expected }))} onClose={onClose} />;
      return <ReceiveDialog {...p} />;
  }
}

function useStep({ transfer: t, onDone }: Props) {
  const toast = useToast();
  const save = useSave();
  const post = (path: string, body: object | undefined, said: string) =>
    save.run(async () => {
      const next = await api<FullTransfer>(`/transfers/${t.id}/${path}`, { method: 'POST', body });
      toast(`${t.number} ${said}.`);
      onDone(next);
    });
  return { ...save, post };
}

function ConfirmDialog(p: Props) {
  const { busy, error, post } = useStep(p);
  return (
    <FormDialog title={`Confirm ${p.transfer.number}?`} submitLabel="Confirm transfer" onClose={p.onClose} onSubmit={() => post('confirm', undefined, 'confirmed. The stock is set aside')} busy={busy} error={error}>
      <p className="text-sm text-muted">The stock is set aside so nobody else can use it. The transfer can&apos;t be edited afterwards, but it can still be cancelled until it leaves.</p>
    </FormDialog>
  );
}

function DispatchDialog(p: Props) {
  const { busy, error, post } = useStep(p);
  const q = useQuantities(p.rows);
  return (
    <FormDialog title={`Dispatch ${p.transfer.number}?`} submitLabel="Dispatch" onClose={p.onClose} onSubmit={() => post('dispatch', { lines: q.lines() }, 'dispatched')} busy={busy} error={error}>
      <p className="text-sm text-muted">Check what is leaving. The goods come out of stock now, and anything not sent is free to use again. This can&apos;t be undone.</p>
      <Quantities value={q} what="Sent" />
    </FormDialog>
  );
}

function ReceiveDialog(p: Props) {
  const { busy, error, post } = useStep(p);
  const q = useQuantities(p.rows);
  const lines = () => q.linesWithReasons().map(({ lineId, quantity, reason }: { lineId: string; quantity: number; reason?: string }) => ({ lineId, quantity, ...(reason && { shortfallReason: reason }) }));
  return (
    <FormDialog title={`Receive ${p.transfer.number}?`} submitLabel="Receive" onClose={p.onClose} onSubmit={() => post('receive', { lines: lines() }, 'received. The stock is in')} busy={busy} error={error}>
      <p className="text-sm text-muted">Enter what arrived. It goes into stock now, and anything missing is recorded as lost on the way. This can&apos;t be undone.</p>
      <Quantities value={q} what="Received" reasons />
    </FormDialog>
  );
}

function CancelDialog(p: Props) {
  const { busy, error, post } = useStep(p);
  const [reason, setReason] = useState('');
  return (
    <FormDialog title={`Cancel ${p.transfer.number}?`} submitLabel="Cancel transfer" danger onClose={p.onClose} onSubmit={() => post('cancel', { reason }, 'cancelled')} busy={busy} error={error}>
      <p className="text-sm text-muted">{p.transfer.status === 'confirmed' ? 'The stock set aside is free to use again. ' : ''}This can&apos;t be undone.</p>
      <Textarea label="Reason" required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
    </FormDialog>
  );
}

/** Puts the transfer on a shipment, so it can have a driver, a vehicle and delivery links. */
function ShipDialog({ transfer: t, onClose }: Props) {
  const router = useRouter();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { f, bind } = useForm({ from: '', to: t.expectedArrivalAt ?? '', receiverName: '', receiverPhone: '' });
  const save = () =>
    run(async () => {
      const x = await api('/shipments', { method: 'POST', body: { transferId: t.id, receiverName: text(f.receiverName), receiverPhone: text(f.receiverPhone), ...(f.from && { expectedDeliveryFrom: f.from }), ...(f.to && { expectedDeliveryTo: f.to }) } });
      toast(`${x.number} created. Choose who carries it.`);
      onClose();
      router.push(`/shipments/${x.id}`);
    });
  return (
    <FormDialog title={`Send ${t.number} by shipment`} submitLabel="Create shipment" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <Notice tone="info">You choose the driver and vehicle on the next page, and dispatch it from there.</Notice>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Arrives from" type="date" {...bind('from')} />
        <Input label="Arrives by" type="date" min={f.from || undefined} {...bind('to')} />
        <Input label="Receiver" maxLength={150} help="Blank uses the warehouse's contact" {...bind('receiverName')} />
        <Input label="Receiver's phone" type="tel" maxLength={20} {...bind('receiverPhone')} />
      </div>
    </FormDialog>
  );
}
