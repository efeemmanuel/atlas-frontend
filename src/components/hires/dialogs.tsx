/** What can be done with a vehicle given out: record money, change the terms, write down that it came back, let somebody off, take a payment back. */
'use client';
import { useState } from 'react';
import { METHODS } from '@/components/billing/types';
import { Checkbox, FormDialog, Input, Select, Textarea, useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { day, exactMoney } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';
import { FullHire, Hire, HireDay, HirePaid } from './types';

interface Props<H = FullHire> { hire: H; onClose: () => void; onDone: () => void }

export function PayHireDialog({ hire: h, today, onClose, onDone }: Props<Hire> & { today: string }) {
  const toast = useToast();
  const { f, bind } = useForm({ amount: String(h.owed || (h.status === 'running' ? h.amount : '')), paidOn: today, method: h.to === 'driver' ? 'cash' : 'transfer', reference: '', note: '' });
  const [twice, setTwice] = useState<string | null>(null); // the reference already used
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useSave();
  const submit = () => run(async () => {
    try {
      const x = await api<FullHire & { paymentNumber: string }>(`/hires/${h.id}/payments`, { method: 'POST', body: { ...f, amount: Number(f.amount), ...(sure && twice === f.reference && { confirmDuplicate: true }) } });
      toast(`${x.paymentNumber} recorded. ${x.owed ? `${h.who} still owes ${exactMoney(x.owed, x.currency)}.` : `${h.who} owes nothing now.`}`);
      onDone();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PAYMENT_REFERENCE_USED') setTwice(f.reference);
      throw e;
    }
  });
  return (
    <FormDialog title={`What did ${h.who} pay?`} onClose={onClose} onSubmit={submit} submitLabel="Record payment" busy={busy} error={error}>
      <p className="text-sm text-muted">{h.owed ? `${exactMoney(h.owed, h.currency)} is owed for ${h.vehicle}. The oldest day is paid first` : `Nothing is owed for ${h.vehicle} today`}{h.nextDueOn ? '; anything more pays the next days ahead.' : '.'}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={`Amount (${h.currency})`} type="number" required min={0.01} step="0.01" inputMode="decimal" {...bind('amount')} />
        <Input label="Date paid" type="date" required max={today} {...bind('paidOn')} />
        <Select label="How" {...bind('method')}>{Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Input label="Reference (optional)" maxLength={100} placeholder="From the bank alert" {...bind('reference')} />
      </div>
      {twice !== null && twice === f.reference && <Checkbox label="I checked: this is other money with the same reference" checked={sure} onChange={(e) => setSure(e.target.checked)} />}
      <Textarea label="Note (optional)" rows={2} maxLength={500} {...bind('note')} />
    </FormDialog>
  );
}

export function EndHireDialog({ hire: h, onClose, onDone }: Props) {
  const toast = useToast();
  const { f, bind } = useForm({ endedOn: h.today, lastAmount: '', note: '' });
  const { busy, error, run } = useSave();
  const submit = () => run(async () => {
    const x = await api<FullHire>(`/hires/${h.id}/end`, { method: 'POST', body: { endedOn: f.endedOn, note: f.note, ...(f.lastAmount && { lastAmount: Number(f.lastAmount) }) } });
    toast(`${h.vehicle} is back.${x.owed ? ` ${h.who} still owes ${exactMoney(x.owed, x.currency)}.` : ''}`);
    onDone();
  });
  return (
    <FormDialog title={`${h.vehicle} came back`} onClose={onClose} onSubmit={submit} submitLabel="It came back" busy={busy} error={error}>
      <p className="text-sm text-muted">No new payment days come after this. What {h.who} owes until then stays owed.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Day it came back" type="date" required min={h.startsOn} max={h.today} {...bind('endedOn')} />
        <Input label={`For the last days (${h.currency}, optional)`} type="number" min={0} step="0.01" inputMode="decimal" help={h.lastDueOn ? `If they still owe something for the days since ${day(h.lastDueOn)}.` : 'If they owe something for the days they had it.'} {...bind('lastAmount')} />
      </div>
      <Textarea label="Note (optional)" rows={2} maxLength={500} placeholder="How it came back" {...bind('note')} />
    </FormDialog>
  );
}

export function ChangeHireDialog({ hire: h, onClose, onDone }: Props) {
  const toast = useToast();
  const { f, bind } = useForm({ amount: String(h.amount), endsOn: h.endsOn ?? '', note: h.note ?? '' });
  const { busy, error, run } = useSave();
  const submit = () => run(async () => {
    await api(`/hires/${h.id}`, { method: 'PATCH', body: { note: f.note, ...(Number(f.amount) !== h.amount && { amount: Number(f.amount) }), ...(f.endsOn !== (h.endsOn ?? '') && { endsOn: f.endsOn || null }) } });
    toast('Saved.');
    onDone();
  });
  return (
    <FormDialog title="Change what was agreed" onClose={onClose} onSubmit={submit} submitLabel="Save" busy={busy} error={error}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={`Every ${h.every} (${h.currency})`} type="number" required min={0.01} step="0.01" inputMode="decimal" help="For the payment days still to come." {...bind('amount')} />
        <Input label="Should be back on (optional)" type="date" min={f.endsOn === h.endsOn ? undefined : h.today} help="Empty: until you write down that it came back." {...bind('endsOn')} />
      </div>
      <Textarea label="Note (optional)" rows={2} maxLength={1000} {...bind('note')} />
    </FormDialog>
  );
}

/** Letting somebody off one payment day, or taking back a payment: both need a reason, and the owners hear of it. */
export function WhyDialog({ hire: h, letOff: c, reverse: p, onClose, onDone }: Props & { letOff?: HireDay; reverse?: HirePaid }) {
  const toast = useToast();
  const { f, bind } = useForm({ reason: '' });
  const { busy, error, run } = useSave();
  const submit = () => run(async () => {
    await api(c ? `/hires/${h.id}/charges/${c.id}/let-off` : `/hires/${h.id}/payments/${p!.id}/reverse`, { method: 'POST', body: f });
    toast(c ? `${h.who} doesn't owe it any more.` : `${p!.number} taken back.`);
    onDone();
  });
  return (
    <FormDialog title={c ? `Let ${h.who} off ${day(c.dueOn)}?` : `Take back ${p!.number}?`} onClose={onClose} onSubmit={submit} submitLabel={c ? 'Let off' : 'Take back payment'} danger busy={busy} error={error}>
      <p className="text-sm text-muted">{c ? `${exactMoney(c.amount - c.paid, h.currency)} won't be asked for.` : `${exactMoney(p!.amount, h.currency)} is owed again.`} It stays on this page with your reason, and the owners are told.</p>
      <Textarea label="Why" required maxLength={500} placeholder={c ? 'The bike was being repaired' : 'Written on the wrong vehicle'} {...bind('reason')} />
    </FormDialog>
  );
}
