/** What a shipment has cost. An entry is never edited: a mistake is reversed, which keeps both on record. */
'use client';
import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, FormDialog, Input, ListSelect, Notice, Panel, Skeleton, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, exactMoney, num, todayIn } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

interface Entry { id: string; type: string | null; amount: number; costDate: string; receiptReference: string | null; note: string | null; reversesId: string | null; tripMoneyId: string | null; reversed: boolean }
interface Costs { currency: string; total: number; unitsDelivered: number; costPerUnit: number | null; entries: Entry[] }

export function ShipmentCosts({ shipmentId, branchId, cancelled }: { shipmentId: string; branchId: string; cancelled: boolean }) {
  const s = useSession();
  const [costs, setCosts] = useState<Costs>();
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [reversing, setReversing] = useState<Entry | null>(null);
  const load = useCallback(() => api(`/shipments/${shipmentId}/costs`).then(setCosts, (e) => setError(e.message)), [shipmentId]);
  useEffect(() => {
    load();
  }, [load]);
  const done = () => {
    setAdding(false);
    setReversing(null);
    load();
  };
  const canAdd = !cancelled && s.canAt('costs.record', branchId);
  const canReverse = s.canAt('costs.reverse', branchId);

  return (
    <Panel title="Delivery costs" action={canAdd && costs && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setAdding(true)}>Add cost</Button>}>
      {error && <Notice>{error}</Notice>}
      {!costs && !error && <Skeleton className="h-16 w-full" />}
      {costs && !costs.entries.length && <p className="text-sm text-muted">No costs recorded yet.</p>}
      {costs && !!costs.entries.length && (
        <>
          <ul className="divide-y divide-line text-sm">
            {costs.entries.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                <span className="min-w-0 flex-1 text-fg">
                  {e.type ?? 'Cost'}{e.reversesId && ' (reversal)'}
                  <span className="block text-xs text-muted">{[day(e.costDate), e.receiptReference, e.note].filter(Boolean).join(' · ')}</span>
                </span>
                {e.reversed && <Badge tone="neutral">Reversed</Badge>}
                {canReverse && !e.reversed && !e.reversesId && !e.tripMoneyId && <Button size="sm" variant="ghost" aria-label={`Reverse ${e.type} ${exactMoney(e.amount, costs.currency)}`} onClick={() => setReversing(e)}>Reverse</Button>}
                <span className={`shrink-0 tabular-nums ${e.reversed ? 'text-muted line-through' : 'text-fg'}`}>{exactMoney(e.amount, costs.currency)}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-between gap-3 border-t border-line pt-3 text-sm">
            <span className="text-muted">{costs.costPerUnit != null ? `${exactMoney(costs.costPerUnit, costs.currency)} for each of ${num(costs.unitsDelivered)} units delivered` : 'Total'}</span>
            <span className="font-semibold tabular-nums text-fg">{exactMoney(costs.total, costs.currency)}</span>
          </div>
        </>
      )}
      {adding && costs && <AddCost shipmentId={shipmentId} currency={costs.currency} onClose={() => setAdding(false)} onDone={done} />}
      {reversing && costs && <Reverse shipmentId={shipmentId} entry={reversing} currency={costs.currency} onClose={() => setReversing(null)} onDone={done} />}
    </Panel>
  );
}

function AddCost({ shipmentId, currency, onClose, onDone }: { shipmentId: string; currency: string; onClose: () => void; onDone: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const [types, setTypes] = useState<{ id: string; name: string; isActive: boolean }[]>([]);
  const { f, set, bind } = useForm({ typeId: '', amount: '', costDate: todayIn(s.branding.timezone), receiptReference: '', note: '' });
  useEffect(() => {
    api('/cost-types').then(setTypes, (e) => setError(e.message));
  }, [setError]);
  const save = () =>
    run(async () => {
      await api(`/shipments/${shipmentId}/costs`, { method: 'POST', body: { costTypeId: f.typeId, amount: Number(f.amount), costDate: f.costDate, receiptReference: text(f.receiptReference), note: text(f.note) } });
      toast('Cost added.');
      onDone();
    });
  return (
    <FormDialog title="Add a cost" submitLabel="Add cost" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <ListSelect label="What for" required placeholder="Search cost types" options={types.filter((t) => t.isActive).map((t) => ({ id: t.id, label: t.name }))} value={f.typeId} onChange={(typeId) => set({ typeId })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={`Amount (${currency})`} type="number" required min={0.01} step="0.01" {...bind('amount')} />
        <Input label="Date" type="date" required {...bind('costDate')} />
      </div>
      <Input label="Receipt number" maxLength={100} {...bind('receiptReference')} />
      <Textarea label="Note" maxLength={500} {...bind('note')} />
    </FormDialog>
  );
}

function Reverse({ shipmentId, entry, currency, onClose, onDone }: { shipmentId: string; entry: Entry; currency: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [reason, setReason] = useState('');
  const save = () =>
    run(async () => {
      await api(`/shipments/${shipmentId}/costs/${entry.id}/reverse`, { method: 'POST', body: { reason } });
      toast('Cost reversed.');
      onDone();
    });
  return (
    <FormDialog title={`Reverse ${exactMoney(entry.amount, currency)} for ${entry.type ?? 'this cost'}?`} submitLabel="Reverse cost" danger onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <p className="text-sm text-muted">Both entries stay on record and cancel each other out. This can&apos;t be undone.</p>
      <Textarea label="Reason" required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
    </FormDialog>
  );
}
