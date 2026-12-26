/** Tabs (words, the chosen one underlined) and a segmented switch. */
'use client';
import { ReactNode, useEffect, useRef } from 'react';

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; icon?: ReactNode; count?: number }[] }) {
  // On a phone the chosen one may lie outside the row.
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = row.current, on = el?.querySelector<HTMLElement>('[aria-selected=true]');
    if (el && on) el.scrollLeft = on.offsetLeft - el.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [value, items.length]);
  return (
    <div ref={row} role="tablist" className="tabs no-scrollbar flex gap-6 overflow-x-auto border-b border-line">
      {items.map((i) => (
        <button
          type="button"
          key={i.value}
          role="tab"
          aria-selected={value === i.value}
          onClick={() => onChange(i.value)}
          className={`tab flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-0.5 pb-2.5 pt-1.5 text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-brand [&>svg]:h-4 [&>svg]:w-4 ${value === i.value ? 'border-brand text-fg' : 'border-transparent text-muted hover:text-fg'}`}
        >
          {i.icon}
          {i.label}
          {i.count != null && <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${value === i.value ? 'bg-brand-soft text-brand' : 'bg-surface-2'}`}>{i.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode; title?: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="no-scrollbar inline-flex max-w-full overflow-x-auto rounded-ctl bg-surface-2 p-1">
      {items.map((i) => (
        <button
          type="button"
          key={i.value}
          role="radio"
          aria-checked={value === i.value}
          title={i.title}
          onClick={() => onChange(i.value)}
          className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[7px] px-3 py-1.5 text-xs font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-brand [&>svg]:h-3.5 [&>svg]:w-3.5 ${value === i.value ? 'bg-surface text-fg shadow-sm dark:bg-fg/15' : 'text-muted hover:text-fg'}`}
        >
          {i.label}
        </button>
      ))}
    </div>
  );
}
