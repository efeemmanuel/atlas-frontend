/** The stock of one product in one warehouse is not what Atlas says: counted again, spoiled, or gone. */
'use client';
import { useState } from 'react';
import { FormDialog, Input, Segmented, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { num } from '@/lib/format';
import { text, useSave } from '@/lib/records';
import type { Row } from './levels';

type Kind = 'count' | 'damage' | 'loss';
export function PutRight({ row: r, onClose, onDone }: { row: Row; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [kind, setKind] = useState<Kind>('count');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const save = () => run(async () => {
    await api('/stock/put-right', { method: 'POST', body: { locationId: r.locationId, productId: r.productId, ...(r.batchId && { batchId: r.batchId }), type: kind, [kind === 'count' ? 'countedQuantity' : 'quantity']: Number(amount), note: text(note) ?? undefined } });
    toast(`${r.productName} is put right.`);
    onDone();
  });
  return (
    <FormDialog title={`Put ${r.productName} right`} submitLabel="Save" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <p className="text-sm text-muted">{r.locationName}{r.batchNumber && `, batch ${r.batchNumber}`}. Atlas says {num(r.onHand)} {r.unitCode}.</p>
      <Segmented label="What happened" value={kind} onChange={setKind} items={[{ value: 'count', label: 'I counted it' }, { value: 'damage', label: 'Spoiled' }, { value: 'loss', label: 'Missing' }]} />
      <Input label={`${kind === 'count' ? 'How many are there' : 'How many'} (${r.unitCode})`} type="number" inputMode="decimal" required min={kind === 'count' ? 0 : 0.001} step="0.001" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <Textarea label="Note" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}
