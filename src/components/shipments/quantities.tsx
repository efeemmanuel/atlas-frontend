/** How many of each product: loaded, delivered, received or corrected. Used by staff and on the delivery link page. */
'use client';
import { useState } from 'react';
import { Input } from '@/components/ui';
import { num } from '@/lib/format';

export interface QuantityRow {
  id: string;
  label: string;
  unit: string;
  expected: number;
}
type Values = Record<string, { quantity: string; reason: string }>;

/** The typed quantities, starting from what is expected (or was already counted), and the lines to send to the API. */
export function useQuantities(rows: QuantityRow[], counted: Record<string, number> = {}) {
  const [typed, setTyped] = useState<Values>({});
  const of = (r: QuantityRow) => typed[r.id] ?? { quantity: String(counted[r.id] ?? r.expected), reason: '' };
  return {
    rows,
    of,
    set: (r: QuantityRow, change: Partial<Values[string]>) => setTyped((t) => ({ ...t, [r.id]: { ...(t[r.id] ?? of(r)), ...change } })),
    lines: () => rows.map((r) => ({ lineId: r.id, quantity: Number(of(r).quantity) })),
    /** With the reason for each line that isn't as expected. */
    linesWithReasons: () => rows.map((r) => ({ lineId: r.id, quantity: Number(of(r).quantity), ...(Number(of(r).quantity) !== r.expected && of(r).reason.trim() && { reason: of(r).reason }) })),
  };
}

export function Quantities({ value: q, what, capped = true, reasons }: { value: ReturnType<typeof useQuantities>; what: string; capped?: boolean; reasons?: boolean }) {
  return (
    <ul className="space-y-3">
      {q.rows.map((r) => {
        const v = q.of(r);
        const short = v.quantity !== '' && Number(v.quantity) < r.expected;
        return (
          <li key={r.id} className="space-y-3 rounded-ctl border border-line p-3">
            <div className="flex items-end justify-between gap-3">
              <p className="min-w-0 text-sm font-medium text-fg">{r.label}<span className="block text-xs font-normal text-muted">{num(r.expected)} {r.unit} expected</span></p>
              <div className="w-28 shrink-0"><Input aria-label={`${what}: ${r.label}`} type="number" inputMode="decimal" required min={0} max={capped ? r.expected : undefined} step="0.001" value={v.quantity} onChange={(e) => q.set(r, { quantity: e.target.value })} /></div>
            </div>
            {reasons && short && <Input label="What happened to the rest?" required maxLength={200} placeholder="2 cartons crushed" value={v.reason} onChange={(e) => q.set(r, { reason: e.target.value })} />}
          </li>
        );
      })}
    </ul>
  );
}
