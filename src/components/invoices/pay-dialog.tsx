/** Money a customer paid: for one invoice, or for whatever is oldest. */
'use client';
import { useState } from 'react';
import { METHODS } from '@/components/billing/types';
import { Checkbox, FormDialog, Input, Option, SearchSelect, Select, Textarea, useToast } from '@/components/ui';
import { useGet } from '@/components/platform/types';
import { api, ApiError } from '@/lib/api';
import { exactMoney, todayIn } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { MoneySummary } from './types';

export function PayDialog({ customer, invoice, onClose, onDone }: { customer?: Option; invoice?: { id: string; number: string; left: number; currency: string }; onClose: () => void; onDone: () => void }) {
  const s = useSession();
  const toast = useToast();
  const today = todayIn(s.branding.timezone);
  const [who, setWho] = useState<Option | null>(customer ?? null);
  const { data: owes } = useGet<MoneySummary>(who ? `/invoices/owed-by/${who.id}` : null);
  const { f, bind } = useForm({ amount: invoice ? `${invoice.left}` : '', paidOn: today, method: 'transfer', reference: '', note: '' });
  const [twice, setTwice] = useState<string | null>(null); // the reference already used
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useSave();
  const submit = () =>
    run(async () => {
      try {
        const p = await api<{ number: string; parts: unknown[] }>('/customer-payments', { method: 'POST', body: { ...f, amount: Number(f.amount), customerPartnerId: who?.id, invoiceId: invoice?.id, ...(sure && twice === f.reference && { confirmDuplicate: true }) } });
        toast(`${p.number} recorded${p.parts.length > 1 ? ` on ${p.parts.length} invoices` : ''}.`);
        onDone();
      } catch (e) {
        if (e instanceof ApiError && e.code === 'PAYMENT_REFERENCE_USED') setTwice(f.reference);
        throw e;
      }
    });
  const cur = invoice?.currency ?? owes?.currency ?? s.branding.currency;
  const more = invoice && owes && owes.owed > invoice.left;
  return (
    <FormDialog title="Record a payment" onClose={onClose} onSubmit={submit} submitLabel="Record payment" busy={busy} error={error}>
      {!customer && <SearchSelect label="Customer" required placeholder="Who paid" value={who} onChange={setWho} url={(q) => `/partners?role=customer&q=${q}`} toOption={(c: { id: string; name: string; code: string }) => ({ id: c.id, label: c.name, note: c.code })} />}
      {invoice ? <p className="text-sm text-muted">{exactMoney(invoice.left, cur)} is left on {invoice.number}. Record less if only part came in.{more && ` They owe ${exactMoney(owes.owed, cur)} in all; anything above this invoice goes to their oldest one.`}</p>
        : owes && <p className="text-sm text-muted">{owes.owed ? `${who?.label} owes ${exactMoney(owes.owed, cur)} on ${owes.open} ${owes.open === 1 ? 'invoice' : 'invoices'}. The oldest is paid first.` : `${who?.label} owes nothing at the moment.`}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={`Amount (${cur})`} type="number" required min={0.01} step="0.01" inputMode="decimal" {...bind('amount')} />
        <Input label="Date paid" type="date" required max={today} {...bind('paidOn')} />
        <Select label="How" {...bind('method')}>{Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Input label="Reference (optional)" maxLength={100} placeholder="From the bank alert" {...bind('reference')} />
      </div>
      {twice !== null && twice === f.reference && <Checkbox label="I checked: this is other money with the same reference" checked={sure} onChange={(e) => setSure(e.target.checked)} />}
      <Textarea label="Note (optional)" rows={2} maxLength={500} {...bind('note')} />
    </FormDialog>
  );
}

/** Taking back a payment recorded by mistake. */
export function ReverseDialog({ payment: p, currency, onClose, onDone }: { payment: { id: string; number: string; whole: number }; currency: string; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { f, bind } = useForm({ reason: '' });
  const { busy, error, run } = useSave();
  const submit = () => run(async () => {
    await api(`/customer-payments/${p.id}/reverse`, { method: 'POST', body: f });
    toast(`${p.number} reversed.`);
    onDone();
  });
  return (
    <FormDialog title={`Reverse ${p.number}?`} onClose={onClose} onSubmit={submit} submitLabel="Reverse payment" danger busy={busy} error={error}>
      <p className="text-sm text-muted">{exactMoney(p.whole, currency)} is owed again on every invoice it paid. It stays in the list, marked as reversed, and the owners are told.</p>
      <Textarea label="Why" required maxLength={500} placeholder="Recorded for the wrong customer" {...bind('reason')} />
    </FormDialog>
  );
}
