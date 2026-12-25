/** Tabs (quiet pill chips) and a segmented switch (pill style). */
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
    <div ref={row} role="tablist" className="tabs no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 py-1">
      {items.map((i) => (
        <button
          type="button"
          key={i.value}
          role="tab"
          aria-selected={value === i.value}
          onClick={() => onChange(i.value)}
          className={`tab flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-brand [&>svg]:h-4 [&>svg]:w-4 ${value === i.value ? 'bg-fg text-bg shadow-sm' : 'text-muted hover:bg-surface-2 hover:text-fg'}`}
        >
          {i.icon}
          {i.label}
          {i.count != null && <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${value === i.value ? 'bg-bg/20' : 'bg-surface-2'}`}>{i.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode; title?: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="no-scrollbar inline-flex max-w-full overflow-x-auto rounded-full border border-line bg-surface-2 p-1">
      {items.map((i) => (
        <button
          type="button"
          key={i.value}
          role="radio"
          aria-checked={value === i.value}
          title={i.title}
          onClick={() => onChange(i.value)}
          className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-brand [&>svg]:h-3.5 [&>svg]:w-3.5 ${value === i.value ? 'bg-surface text-fg shadow-sm dark:bg-fg/15' : 'text-muted hover:text-fg'}`}
        >
          {i.label}
        </button>
      ))}
    </div>
  );
}
