/** A colour: the usual ones to tap, or any other. */
'use client';
import { SWATCHES } from '@/lib/appearance';

export function Swatches({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  const custom = !SWATCHES.includes(value);
  return (
    <div role="group" aria-label={label} className="space-y-2">
      <p className="text-sm font-medium text-fg">{label}</p>
      <div className="flex flex-wrap gap-2.5">
        {SWATCHES.map((c) => <button key={c} type="button" aria-label={`Use ${c}`} aria-pressed={value === c} onClick={() => onChange(c)} className={`h-9 w-9 rounded-full outline-none ring-offset-2 ring-offset-bg transition focus-visible:ring-2 focus-visible:ring-fg ${value === c ? 'ring-2 ring-fg' : ''}`} style={{ background: c }} />)}
        <label className={`relative flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-muted text-lg text-muted ring-offset-2 ring-offset-bg focus-within:ring-2 focus-within:ring-fg ${custom ? 'ring-2 ring-fg' : ''}`} style={custom ? { background: value } : undefined}>
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label="Another colour" />
          {!custom && <span aria-hidden>+</span>}
        </label>
      </div>
    </div>
  );
}
