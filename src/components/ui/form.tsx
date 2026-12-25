/** Form controls: label, help and error always in the same place; errors are announced to screen readers. */
'use client';
import { isHidden } from '@/lib/format';
import { forwardRef, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes, useId } from 'react';

export const CONTROL =
  'w-full rounded-ctl border border-edge bg-surface px-3 text-sm text-fg placeholder:text-muted outline-none transition focus:border-brand focus:ring-2 focus:ring-brand-soft disabled:opacity-60 aria-[invalid=true]:border-bad';

interface Wrap {
  label?: string;
  help?: string;
  error?: string;
  icon?: ReactNode;
}

export function FieldShell({ id, label, help, error, children }: Wrap & { id: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      {label && <label htmlFor={id} className="block text-sm font-medium text-fg">{label}</label>}
      {children}
      {error ? <p id={`${id}-err`} role="alert" className="text-xs text-bad">{error}</p> : help ? <p id={`${id}-help`} className="text-xs text-muted">{help}</p> : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & Wrap>(function Input({ label, help: about, error, icon, className = '', ...given }, ref) {
  const auto = useId();
  const id = given.id ?? auto;
  // Dots stand for something this person may not see. Saving the form leaves it as it is.
  const hidden = isHidden(given.value) && !given.readOnly;
  const rest = hidden ? { ...given, type: 'text', readOnly: true, title: 'Hidden from you' } : given;
  const help = hidden ? "Hidden from you. Saving won't change it." : about;
  return (
    <FieldShell id={id} label={label} help={help} error={error}>
      <div className="relative">
        {icon && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted [&>svg]:h-4 [&>svg]:w-4">{icon}</span>}
        <input {...rest} ref={ref} id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : help ? `${id}-help` : undefined} className={`${CONTROL} h-10 ${icon ? 'pl-9' : ''} ${className}`} />
      </div>
    </FieldShell>
  );
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & Wrap>(function Select({ label, help, error, className = '', children, ...rest }, ref) {
  const auto = useId();
  const id = rest.id ?? auto;
  return (
    <FieldShell id={id} label={label} help={help} error={error}>
      <select {...rest} ref={ref} id={id} aria-invalid={!!error} className={`${CONTROL} h-10 pr-8 ${className}`}>
        {children}
      </select>
    </FieldShell>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & Wrap>(function Textarea({ label, help, error, className = '', ...rest }, ref) {
  const auto = useId();
  const id = rest.id ?? auto;
  return (
    <FieldShell id={id} label={label} help={help} error={error}>
      <textarea rows={3} {...rest} ref={ref} id={id} aria-invalid={!!error} className={`${CONTROL} py-2 ${className}`} />
    </FieldShell>
  );
});

/** One choice in a list where several can be ticked. */
export function Checkbox({ label, help, note, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { label: string; help?: string; /** What to know about the choice made: shown as a caution. */ note?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm text-fg has-[:disabled]:cursor-default">
      <input type="checkbox" {...rest} className="mt-0.5 h-4 w-4 shrink-0 accent-brand outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60" />
      <span>{label}{help && <span className="block text-xs text-muted">{help}</span>}{note && <span className="mt-0.5 block text-xs font-medium text-warn">{note}</span>}</span>
    </label>
  );
}

/** One choice out of a few, each with a line that explains it. */
export function ChoiceCards({ label, value, onChange, items }: { label: string; value: string; onChange: (v: string) => void; items: { value: string; label: string; about: string }[] }) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-3 sm:grid-cols-2">
      {items.map((i) => (
        <label key={i.value} className={`flex cursor-pointer items-start gap-3 rounded-ctl border p-4 text-sm transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand ${value === i.value ? 'border-brand bg-brand-soft' : 'border-edge hover:bg-surface-2'}`}>
          <input type="radio" name={name} checked={value === i.value} onChange={() => onChange(i.value)} className="mt-0.5 h-4 w-4 shrink-0 accent-brand outline-none" />
          <span className="min-w-0"><span className="block font-medium text-fg">{i.label}</span><span className="block text-xs text-muted">{i.about}</span></span>
        </label>
      ))}
    </div>
  );
}

/** An on/off switch (for settings). */
export function Switch({ checked, onChange, label, help, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; help?: string; disabled?: boolean }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-sm font-medium text-fg">{label}</span>
        {help && <span className="block text-xs text-muted">{help}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition outline-none focus-visible:ring-2 focus-visible:ring-brand ${checked ? 'bg-brand' : 'bg-muted/40'} disabled:opacity-50`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </label>
  );
}
