/** What was paid at the door: on the driver's link and in the office. Uses no session. */
'use client';
import { useState } from 'react';
import { Input, Segmented, Textarea } from '@/components/ui';
import { exactMoney } from '@/lib/format';

/** `expected` null: this person may not see amounts, so they type what they were told. */
export function usePaid(expected: number | null) {
  const [how, setHow] = useState<'cash' | 'transfer' | 'none' | ''>('');
  const [amount, setAmount] = useState(expected?.toString() ?? '');
  const [note, setNote] = useState('');
  const got = how === 'none' ? 0 : Number(amount);
  const less = how !== '' && (expected === null ? how === 'none' : got < expected);
  return { how, setHow, amount, setAmount, note, setNote, less, body: how ? { amount: got, method: how === 'transfer' ? 'transfer' : 'cash', ...(note.trim() && { note: note.trim() }) } : undefined };
}

export function PaidFields({ value: v, expected, currency, title }: { value: ReturnType<typeof usePaid>; expected: number | null; currency: string; title?: string }) {
  return (
    <fieldset className="space-y-3 rounded-ctl border border-line bg-surface-2 p-4">
      <legend className="sr-only">Money to collect</legend>
      <p className="text-sm font-medium text-fg">{title ?? (expected === null ? 'Money was to be collected here' : <>To pay now: <span className="text-lg font-semibold tabular-nums">{exactMoney(expected, currency)}</span></>)}</p>
      <Segmented label="How was it paid?" value={v.how} onChange={v.setHow} items={[{ value: 'cash', label: 'Cash' }, { value: 'transfer', label: 'Transfer' }, { value: 'none', label: 'Nothing paid' }]} />
      {(v.how === 'cash' || v.how === 'transfer') && <Input label={`Amount paid (${currency})`} type="number" required inputMode="decimal" min={0.01} max={expected ?? undefined} step="0.01" value={v.amount} onChange={(e) => v.setAmount(e.target.value)} help={v.how === 'transfer' ? 'The office looks in the bank whether it came.' : undefined} />}
      {(v.less || (expected === null && v.how !== '')) && <Textarea label={v.less ? 'Why is it less?' : 'If it is less, why?'} required={v.less} rows={2} maxLength={300} value={v.note} onChange={(e) => v.setNote(e.target.value)} />}
    </fieldset>
  );
}
