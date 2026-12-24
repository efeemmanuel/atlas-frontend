/** Type in what you counted. Never shows what is expected or what the other person counted. */
'use client';
import { useState } from 'react';
import { FormDialog, Input, Textarea } from '@/components/ui';
import { useSave } from '@/lib/records';
import { CountedLine, Stage } from './types';

export interface CountRow {
  key: string;
  label: string;
  unit: string;
  /** For the person receiving a transfer: how many were sent, so a shortfall needs a reason. */
  sent?: number;
}

export function CountDialog({ title, intro, submitLabel, stage, rows, note, onClose, send }: { title: string; intro: string; submitLabel: string; stage: Stage; rows: CountRow[]; /** Also ask what they found: it settles a difference. */ note?: boolean; onClose: () => void; send: (lines: CountedLine[], note: string) => Promise<void> }) {
  const { busy, error, run } = useSave();
  const [found, setFound] = useState('');
  const [typed, setTyped] = useState<Record<string, { quantity: string; reason: string }>>({});
  const of = (key: string) => typed[key] ?? { quantity: '', reason: '' };
  const set = (key: string, c: Partial<{ quantity: string; reason: string }>) => setTyped((t) => ({ ...t, [key]: { ...of(key), ...t[key], ...c } }));
  const submit = () => run(() => send(rows.map((r) => ({ key: r.key, quantity: Number(of(r.key).quantity), ...(of(r.key).reason.trim() && { reason: of(r.key).reason }) })), found));
  return (
    <FormDialog title={title} submitLabel={submitLabel} onClose={onClose} onSubmit={submit} busy={busy} error={error}>
      <p className="text-sm text-muted">{intro}</p>
      <ul className="space-y-3">
        {rows.map((r) => {
          const v = of(r.key);
          const short = r.sent !== undefined && v.quantity !== '' && Number(v.quantity) < r.sent;
          return (
            <li key={r.key} className="space-y-3 rounded-ctl border border-line p-3">
              <div className="flex items-end justify-between gap-3">
                <p className="min-w-0 text-sm font-medium text-fg">{r.label}<span className="block text-xs font-normal text-muted">{r.unit}</span></p>
                <div className="w-28 shrink-0"><Input aria-label={`Counted: ${r.label}`} type="number" inputMode="decimal" required min={0} step="0.001" value={v.quantity} onChange={(e) => set(r.key, { quantity: e.target.value })} /></div>
              </div>
              {stage === 'transfer_receive' && (short || r.sent === undefined) && <Input label={short ? 'What happened to the rest?' : 'Anything missing or damaged?'} required={short} maxLength={300} placeholder="2 cartons crushed" value={v.reason} onChange={(e) => set(r.key, { reason: e.target.value })} />}
            </li>
          );
        })}
      </ul>
      {note && <Textarea label="What did you find?" required maxLength={500} placeholder="One carton was behind the pallet" value={found} onChange={(e) => setFound(e.target.value)} />}
    </FormDialog>
  );
}
