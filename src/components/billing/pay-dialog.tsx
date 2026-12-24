/** Money for an invoice: Atlas recording what came in, or the business saying it paid. */
'use client';
import { FormDialog, Input, Select, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { exactMoney } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';
import { Invoice, leftOf, METHODS } from './types';

export function PayDialog({ invoice: i, side, today, onClose, onDone }: { invoice: Invoice; side: 'atlas' | 'business'; today: string; onClose: () => void; onDone: (i: Invoice) => void }) {
  const left = leftOf(i);
  const told = side === 'atlas' ? i.notice : null;
  const { f, bind } = useForm({ amount: `${told?.amount ?? left}`, paidOn: told?.paidOn ?? today, method: 'transfer', reference: told?.reference ?? '', note: '' });
  const { busy, error, run } = useSave();
  const submit = () =>
    run(async () => {
      const { method, ...rest } = f;
      const body = { ...rest, amount: Number(f.amount), ...(side === 'atlas' && { method }) };
      onDone(await api(side === 'atlas' ? `/platform/billing/invoices/${i.id}/payments` : `/billing/invoices/${i.id}/notice`, { method: 'POST', body }));
    });
  return (
    <FormDialog title={side === 'atlas' ? 'Record a payment' : 'Tell Atlas you have paid'} onClose={onClose} onSubmit={submit} submitLabel={side === 'atlas' ? 'Record payment' : 'Send'} busy={busy} error={error}>
      <p className="text-sm text-muted">{side === 'atlas' ? `${exactMoney(left, i.currency)} is left on ${i.number}. Record less if only part came in.` : `Atlas checks its account for the money, then marks ${i.number} as paid.`}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={`Amount (${i.currency})`} type="number" required min={0.01} max={left} step="0.01" inputMode="decimal" {...bind('amount')} />
        <Input label="Date paid" type="date" required max={today} {...bind('paidOn')} />
        {side === 'atlas' && <Select label="How" {...bind('method')}>{Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}
        <Input label="Reference (optional)" maxLength={100} {...bind('reference')} placeholder="From the bank alert" />
      </div>
      <Textarea label="Note (optional)" rows={2} maxLength={500} {...bind('note')} />
    </FormDialog>
  );
}
