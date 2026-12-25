/** The short steps of cash on delivery: the second count, missing money, a wrong amount, a transfer in the bank, and paying a client. */
'use client';
import { useState } from 'react';
import { METHODS } from '@/components/billing/types';
import { Checkbox, FormDialog, Input, Notice, Segmented, Select, Textarea, useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { exactMoney, todayIn } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Client, Collection, FullCashHandover, FullPayout } from './types';

interface Base { onClose: () => void; onDone: () => void }
const NUMBER = { type: 'number', required: true, step: '0.01', inputMode: 'decimal' } as const;

export function SecondCountDialog({ handover: h, onClose, onDone }: Base & { handover: FullCashHandover }) {
  const toast = useToast();
  const { f, bind } = useForm({ counted: '' });
  const { busy, error, run } = useSave();
  const submit = () => run(async () => {
    const x = await api<FullCashHandover>(`/cash/handovers/${h.id}/confirm`, { method: 'POST', body: { counted: Number(f.counted) } });
    toast(x.short ? `Both counts agree. ${exactMoney(x.short, x.currency)} is missing.` : 'Both counts agree. The cash is in the office.', x.short ? 'bad' : undefined);
    onDone();
  });
  return (
    <FormDialog title={`Count ${h.number}`} onClose={onClose} onSubmit={submit} submitLabel="That is my count" busy={busy} error={error}>
      <p className="text-sm text-muted">{h.you.first ? 'Nobody else can count cash in this branch, so count it once more yourself.' : `Count the cash yourself. You aren't told what ${h.countedBy} counted.`}</p>
      <Input label={`You counted (${h.currency})`} min={0} {...NUMBER} {...bind('counted')} />
    </FormDialog>
  );
}

export function MissingDialog({ handover: h, letOff, onClose, onDone }: Base & { handover: FullCashHandover; letOff?: boolean }) {
  const toast = useToast();
  const { f, bind } = useForm({ amount: String(h.short), note: '' });
  const { busy, error, run } = useSave();
  const submit = () => run(async () => {
    const x = await api<FullCashHandover>(`/cash/handovers/${h.id}/${letOff ? 'let-off' : 'brought'}`, { method: 'POST', body: { amount: Number(f.amount), ...(f.note.trim() && { note: f.note.trim() }) } });
    toast(x.short ? `${exactMoney(x.short, x.currency)} is still missing.` : 'Nothing is missing any more.');
    onDone();
  });
  return (
    <FormDialog title={letOff ? `Let ${h.who} off?` : `What did ${h.who} bring?`} onClose={onClose} onSubmit={submit} submitLabel={letOff ? 'Let off' : 'Save'} danger={letOff} busy={busy} error={error}>
      <p className="text-sm text-muted">{exactMoney(h.short, h.currency)} is missing. The owners are told what you write here.</p>
      <Input label={`Amount (${h.currency})`} min={0.01} max={h.short} {...NUMBER} {...bind('amount')} />
      <Textarea label={letOff ? 'Why' : 'Note (optional)'} required={letOff} rows={2} maxLength={300} {...bind('note')} />
    </FormDialog>
  );
}

export function CorrectDialog({ money: c, onClose, onDone }: Base & { money: Collection }) {
  const toast = useToast();
  const { f, bind } = useForm({ amount: String(c.collected ?? ''), reason: '' });
  const { busy, error, run } = useSave();
  const submit = () => run(async () => {
    await api(`/cash/collections/${c.id}/correct`, { method: 'POST', body: { amount: Number(f.amount), reason: f.reason } });
    toast('Amount put right.');
    onDone();
  });
  return (
    <FormDialog title={`What was really paid for ${c.shipment}?`} onClose={onClose} onSubmit={submit} submitLabel="Save" busy={busy} error={error}>
      <p className="text-sm text-muted">Only when it was typed wrong at the door. The owners are told.</p>
      <Input label={`Amount paid (${c.currency})`} min={0} max={c.expected ?? undefined} {...NUMBER} {...bind('amount')} />
      <Textarea label="What was wrong" required rows={2} maxLength={300} {...bind('reason')} />
    </FormDialog>
  );
}

export function TransferDialog({ money: c, onClose, onDone }: Base & { money: Collection }) {
  const toast = useToast();
  const [came, setCame] = useState<'yes' | 'no'>('yes');
  const { busy, error, run } = useSave();
  const submit = () => run(async () => {
    await api(`/cash/collections/${c.id}/arrived`, { method: 'POST', body: { arrived: came === 'yes' } });
    toast(came === 'yes' ? 'The transfer is in.' : `${c.who} is asked for it now.`);
    onDone();
  });
  return (
    <FormDialog title={`Is ${exactMoney(c.collected ?? 0, c.currency)} in the bank?`} onClose={onClose} onSubmit={submit} submitLabel="Save" danger={came === 'no'} busy={busy} error={error}>
      <p className="text-sm text-muted">{c.receiver ?? 'The receiver'} said they sent it for {c.shipment}. Look in the bank itself: an alert or a picture can be false.</p>
      <Segmented label="Is it there?" value={came} onChange={setCame} items={[{ value: 'yes', label: 'Yes, it is there' }, { value: 'no', label: 'No, it never came' }]} />
      {came === 'no' && <Notice tone="warn">It goes to what {c.who} holds, and they are asked for it.</Notice>}
    </FormDialog>
  );
}

export function PayClientDialog({ client: c, onClose, onDone }: Base & { client: Pick<Client, 'id' | 'client' | 'currency' | 'ready' | 'coming' | 'deliveries'> }) {
  const s = useSession();
  const toast = useToast();
  const today = todayIn(s.branding.timezone);
  const { f, bind } = useForm({ paidOn: today, method: 'transfer', reference: '', note: '' });
  const [twice, setTwice] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useSave();
  const submit = () => run(async () => {
    try {
      const o = await api<FullPayout>('/cash/payouts', { method: 'POST', body: { ...f, customerPartnerId: c.id, amount: c.ready, ...(sure && twice === f.reference && { confirmDuplicate: true }) } });
      toast(`${o.number} saved. ${o.client} got ${exactMoney(o.amount, o.currency)}.`);
      onDone();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PAYMENT_REFERENCE_USED') setTwice(f.reference);
      throw e;
    }
  });
  return (
    <FormDialog title={`Pay ${c.client}`} onClose={onClose} onSubmit={submit} submitLabel="It is paid" busy={busy} error={error}>
      <p className="text-sm text-muted">Pay them first, then write it down here. It covers {c.deliveries === 1 ? 'one delivery' : `${c.deliveries} deliveries`}.{c.coming > 0 && ` ${exactMoney(c.coming, c.currency)} more is on its way to the office.`}</p>
      <p className="text-2xl font-semibold tabular-nums text-fg">{exactMoney(c.ready, c.currency)}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Date paid" type="date" required max={today} {...bind('paidOn')} />
        <Select label="How" {...bind('method')}>{Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Input label="Reference (optional)" maxLength={100} {...bind('reference')} />
      </div>
      {twice !== null && twice === f.reference && <Checkbox label="I checked: this is another payment with the same reference" checked={sure} onChange={(e) => setSure(e.target.checked)} />}
      <Textarea label="Note (optional)" rows={2} maxLength={500} {...bind('note')} />
    </FormDialog>
  );
}

export function TakeBackDialog({ payout: o, onClose, onDone }: Base & { payout: FullPayout }) {
  const toast = useToast();
  const { f, bind } = useForm({ reason: '' });
  const { busy, error, run } = useSave();
  const submit = () => run(async () => { await api(`/cash/payouts/${o.id}/reverse`, { method: 'POST', body: f }); toast(`${o.number} taken back.`); onDone(); });
  return (
    <FormDialog title={`Take back ${o.number}?`} onClose={onClose} onSubmit={submit} submitLabel="Take back" danger busy={busy} error={error}>
      <p className="text-sm text-muted">{exactMoney(o.amount, o.currency)} is owed to {o.client} again. It stays on this page with your reason, and the owners are told.</p>
      <Textarea label="Why" required maxLength={500} placeholder="It was never sent" {...bind('reason')} />
    </FormDialog>
  );
}
