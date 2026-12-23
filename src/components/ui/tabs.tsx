/** Tabs (underline style, as in the calendar design) and a segmented switch (pill style). */
'use client';
import { ReactNode } from 'react';

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; icon?: ReactNode; count?: number }[] }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-line">
      {items.map((i) => (
        <button
          type="button"
          key={i.value}
          role="tab"
          aria-selected={value === i.value}
          onClick={() => onChange(i.value)}
          className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium outline-none transition focus-visible:text-brand [&>svg]:h-4 [&>svg]:w-4 ${value === i.value ? 'border-brand text-fg' : 'border-transparent text-muted hover:text-fg'}`}
        >
          {i.icon}
          {i.label}
          {i.count != null && <span className="rounded-full bg-surface-2 px-1.5 text-xs text-muted">{i.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode; title?: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full border border-line bg-surface-2 p-1">
      {items.map((i) => (
        <button
          type="button"
          key={i.value}
          role="radio"
          aria-checked={value === i.value}
          title={i.title}
          onClick={() => onChange(i.value)}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-brand [&>svg]:h-3.5 [&>svg]:w-3.5 ${value === i.value ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg'}`}
        >
          {i.label}
        </button>
      ))}
    </div>
  );
}
