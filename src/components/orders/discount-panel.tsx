/** An order that sells below the price: what is given away, and the decision about it. */
'use client';
import { useState } from 'react';
import { Button, FormDialog, Notice, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { exactMoney, when } from '@/lib/format';
import { text, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { FullOrder } from './types';

export function DiscountNotice({ order: o, onDone }: { order: FullOrder; onDone: (o: FullOrder) => void }) {
  const s = useSession();
  const [asking, setAsking] = useState<'approve' | 'refuse' | null>(null);
  const d = o.discount;
  if (!d || (o.status !== 'draft' && d.status !== 'approved')) return null;
  const off = d.discountAmount ? `${exactMoney(d.discountAmount, o.currency)} below the price` : 'Below the price';
  const unpriced = d.unpriced ? `${d.discountAmount ? ', and ' : ''}${d.unpriced} ${d.unpriced === 1 ? 'product has' : 'products have'} no price` : '';
  const what = `${d.discountAmount || !d.unpriced ? off : ''}${unpriced}.`;
  const by = `${d.by ?? 'Somebody from Atlas'}${d.at ? `, ${when(d.at, s.branding.timezone)}` : ''}${d.note ? `: ${d.note}` : ''}`;
  return (
    <>
      <Notice tone={d.status === 'approved' ? 'ok' : d.status === 'refused' ? 'bad' : 'warn'} title={d.status === 'approved' ? 'Discount approved' : d.status === 'refused' ? 'Discount refused' : 'The discount waits for approval'}>
        <p>{what} {d.status === 'waiting' ? `${d.canDecide ? `Priced by ${d.pricedBy ?? 'somebody else'}.` : "It can't be confirmed until somebody else approves it."}` : by}</p>
        {d.canDecide && <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" onClick={() => setAsking('approve')}>Approve discount</Button><Button size="sm" variant="secondary" onClick={() => setAsking('refuse')}>Refuse</Button></div>}
      </Notice>
      {asking && <DecideDialog order={o} what={what} approve={asking === 'approve'} onClose={() => setAsking(null)} onDone={(next) => { onDone(next); setAsking(null); }} />}
    </>
  );
}

function DecideDialog({ order: o, what, approve, onClose, onDone }: { order: FullOrder; what: string; approve: boolean; onClose: () => void; onDone: (o: FullOrder) => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [note, setNote] = useState('');
  const send = () => run(async () => {
    const next = await api<FullOrder>(`/orders/${o.id}/discount`, { method: 'POST', body: { approve, note: text(note) ?? undefined } });
    toast(`Discount on ${o.number} ${approve ? 'approved' : 'refused'}.`);
    onDone(next);
  });
  return (
    <FormDialog title={approve ? 'Approve this discount?' : 'Refuse this discount?'} submitLabel={approve ? 'Approve' : 'Refuse'} danger={!approve} onClose={onClose} onSubmit={send} busy={busy} error={error}>
      <p className="text-sm text-muted">{what} {approve ? 'It counts for these products and prices only: if they change, it asks again.' : 'The prices have to change before the order can go on.'}</p>
      <Textarea label={approve ? 'Note' : 'Why'} required={!approve} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}
