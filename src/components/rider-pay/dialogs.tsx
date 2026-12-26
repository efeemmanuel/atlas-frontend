/** Paying a rider, how one rider is paid, and taking a payment back. */
'use client';
import { useState } from 'react';
import { METHODS } from '@/components/billing/types';
import { Checkbox, FormDialog, Input, Notice, Select, Textarea, useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { exactMoney, todayIn } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { FullRiderPayment, OwedRider, PAY_HOW, PayHow, RiderPayOf, rateWords } from './types';

interface Base { onClose: () => void; onDone: () => void }

/** `deliveries` is how many it covers; with a branch picked, only those of that branch. */
export function PayRiderDialog({ rider: r, branchId, onClose, onDone }: Base & { branchId?: string; rider: Pick<OwedRider, 'id' | 'who' | 'currency' | 'owed' | 'deliveries' | 'unpriced' | 'holds' | 'short'> }) {
  const s = useSession();
  const toast = useToast();
  const today = todayIn(s.branding.timezone);
  const { f, bind } = useForm({ paidOn: today, method: 'transfer', reference: '', note: '' });
  const [twice, setTwice] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useSave();
  const submit = () => run(async () => {
    try {
      const o = await api<FullRiderPayment>('/rider-pay/payments', { method: 'POST', body: { ...f, driverId: r.id, amount: r.owed, ...(branchId && { branchId }), ...(sure && twice === f.reference && { confirmDuplicate: true }) } });
      toast(`${o.number} saved. ${o.who} got ${exactMoney(o.amount, o.currency)}.`);
      onDone();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'RIDER_PAY_SAME_REFERENCE') setTwice(f.reference);
      throw e;
    }
  });
  const has = [r.holds > 0 && `still holds ${exactMoney(r.holds, r.currency)} in cash`, r.short > 0 && `has ${exactMoney(r.short, r.currency)} missing`].filter(Boolean).join(' and ');
  return (
    <FormDialog title={`Pay ${r.who}`} onClose={onClose} onSubmit={submit} submitLabel="It is paid" busy={busy} error={error}>
      <p className="text-sm text-muted">Pay them first, then write it down here. It covers {r.deliveries === 1 ? 'one delivery' : `${r.deliveries} deliveries`}.{r.unpriced > 0 && ` ${r.unpriced === 1 ? 'One more waits' : `${r.unpriced} more wait`} for a delivery price.`}</p>
      <p className="text-2xl font-semibold tabular-nums text-fg">{exactMoney(r.owed, r.currency)}</p>
      {has && <Notice tone="warn">{r.who} {has}. Atlas doesn&apos;t take it off their pay.</Notice>}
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

export function RateDialog({ rider: r, onClose, onDone }: Base & { rider: RiderPayOf }) {
  const toast = useToast();
  const { f, bind } = useForm({ how: r.rate.own ? r.rate.how : 'usual', value: r.rate.own && r.rate.value ? String(r.rate.value) : '' });
  const { busy, error, run } = useSave();
  const amount = f.how === 'fixed' || f.how === 'percent';
  const submit = () => run(async () => {
    await api(`/rider-pay/riders/${r.id}`, { method: 'PUT', body: { how: f.how, ...(amount && { value: Number(f.value) }) } });
    toast(`How ${r.who} is paid is saved.`);
    onDone();
  });
  return (
    <FormDialog title={`How is ${r.who} paid?`} onClose={onClose} onSubmit={submit} submitLabel="Save" busy={busy} error={error}>
      <Select label="For each delivery" {...bind('how')}>
        <option value="usual">Like everybody: {rateWords(r.rate.business, r.currency).toLowerCase()}</option>
        {(Object.keys(PAY_HOW) as PayHow[]).map((k) => <option key={k} value={k}>{PAY_HOW[k]}</option>)}
      </Select>
      {amount && <Input label={f.how === 'percent' ? 'Percentage' : `Amount (${r.currency})`} type="number" inputMode="decimal" required min={0.01} max={f.how === 'percent' ? 100 : undefined} step="0.01" {...bind('value')} />}
      <p className="text-sm text-muted">It counts for deliveries from now on. What they earned already stays as it is.</p>
    </FormDialog>
  );
}

export function TakeBackPayDialog({ payment: o, onClose, onDone }: Base & { payment: FullRiderPayment }) {
  const toast = useToast();
  const { f, bind } = useForm({ reason: '' });
  const { busy, error, run } = useSave();
  const submit = () => run(async () => { await api(`/rider-pay/payments/${o.id}/reverse`, { method: 'POST', body: f }); toast(`${o.number} taken back.`); onDone(); });
  return (
    <FormDialog title={`Take back ${o.number}?`} onClose={onClose} onSubmit={submit} submitLabel="Take back" danger busy={busy} error={error}>
      <p className="text-sm text-muted">{exactMoney(o.amount, o.currency)} is owed to {o.who} again. It stays on this page with your reason, and the owners are told.</p>
      <Textarea label="Why" required minLength={3} maxLength={500} placeholder="It was never sent" {...bind('reason')} />
    </FormDialog>
  );
}
