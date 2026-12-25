/** Period picker used by the dashboard and analytics: quick ranges plus custom dates. */
'use client';
import { CalendarDays } from 'lucide-react';
import { daysBack, todayIn } from '@/lib/format';
import { Segmented } from './ui';

export type Preset = '7' | '30' | '90' | '365' | 'custom';
export interface Period { preset: Preset; from: string; to: string }

/** With a timezone: by the business's own day. */
export function periodFor(preset: Preset, timeZone?: string): Period {
  if (!timeZone) return { preset, from: daysBack(Number(preset) - 1), to: daysBack(0) };
  const to = todayIn(timeZone);
  return { preset, from: new Date(Date.parse(`${to}T00:00:00Z`) - (Number(preset) - 1) * 86_400_000).toISOString().slice(0, 10), to };
}

export function PeriodPicker({ value, onChange, long }: { value: Period; /** Offers a year too. */ long?: boolean; onChange: (p: Period) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Segmented
        label="Period"
        value={value.preset}
        onChange={(p) => onChange(p === 'custom' ? { ...value, preset: 'custom' } : periodFor(p))}
        items={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }, ...(long ? [{ value: '365' as const, label: '12 months' }] : []), { value: 'custom', label: <><CalendarDays /> Custom</> }]}
      />
      {value.preset === 'custom' && (
        <div className="flex items-center gap-1.5 text-sm">
          <input type="date" aria-label="From" value={value.from} max={value.to} onChange={(e) => onChange({ ...value, from: e.target.value })} className="h-9 rounded-ctl border border-edge bg-surface px-2 text-fg" />
          <span className="text-muted">to</span>
          <input type="date" aria-label="To" value={value.to} min={value.from} onChange={(e) => onChange({ ...value, to: e.target.value })} className="h-9 rounded-ctl border border-edge bg-surface px-2 text-fg" />
        </div>
      )}
    </div>
  );
}
