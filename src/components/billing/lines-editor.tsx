/** What is charged, line by line. Less than zero is a discount. */
'use client';
import { Plus, Trash2 } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { BillLine } from './types';

export interface TypedLine { key: number; text: string; amount: string }
let last = 0;
export const typed = (lines: BillLine[]): TypedLine[] => lines.map((l) => ({ key: ++last, text: l.text, amount: `${l.amount}` }));
export const newLine = (): TypedLine => ({ key: ++last, text: '', amount: '' });
export const plain = (lines: TypedLine[]): BillLine[] => lines.map((l) => ({ text: l.text, amount: Number(l.amount) || 0 }));

export function LinesEditor({ lines, onChange, currency, addLabel = 'Add a line', keepOne, disabled }: { lines: TypedLine[]; onChange: (l: TypedLine[]) => void; currency: string; addLabel?: string; keepOne?: boolean; disabled?: boolean }) {
  const set = (key: number, change: Partial<TypedLine>) => onChange(lines.map((l) => (l.key === key ? { ...l, ...change } : l)));
  return (
    <div className="space-y-3">
      {lines.map((l, n) => (
        <div key={l.key} className="flex items-end gap-2">
          <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-[1fr_11rem]">
            <Input label="What for" aria-label={`Line ${n + 1}: what for`} required maxLength={200} disabled={disabled} value={l.text} onChange={(e) => set(l.key, { text: e.target.value })} placeholder="e.g. Extra training day" />
            <Input label={`Amount (${currency})`} aria-label={`Line ${n + 1}: amount`} type="number" step="0.01" required inputMode="decimal" disabled={disabled} value={l.amount} onChange={(e) => set(l.key, { amount: e.target.value })} />
          </div>
          {!disabled && (!keepOne || lines.length > 1) && <Button size="icon" variant="ghost" className="mb-0.5" aria-label={`Remove line ${n + 1}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => onChange(lines.filter((x) => x.key !== l.key))} />}
        </div>
      ))}
      {!disabled && <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => onChange([...lines, newLine()])}>{addLabel}</Button>}
    </div>
  );
}
