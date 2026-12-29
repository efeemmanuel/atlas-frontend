/** Form controls: label, help and error always in the same place; errors are announced to screen readers. */
'use client';
import { isHidden } from '@/lib/format';
import { Eye, EyeOff } from 'lucide-react';
import { forwardRef, InputHTMLAttributes, ChangeEvent, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes, useEffect, useEffectEvent, useId, useRef, useState } from 'react';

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

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & Wrap & { /** For pages with one short form: easier to press on a phone. */ big?: boolean; /** Sits at the end of the field: a small button. */ end?: ReactNode }>(function Input({ label, help: about, error, icon, big, end, className = '', ...given }, ref) {
  const auto = useId();
  const id = given.id ?? auto;
  // Dots stand for something this person may not see. Saving the form leaves it as it is.
  const hidden = isHidden(given.value) && !given.readOnly;
  const rest = hidden ? { ...given, type: 'text', readOnly: true, title: 'Hidden from you' } : given;
  const help = hidden ? "Hidden from you. Saving won't change it." : about;
  // Typed, or filled in by the browser, before the page's own code was there (a slow network): it stands in the field, so the form has to hear it.
  const box = useRef<HTMLDivElement>(null);
  const early = useEffectEvent(() => {
    const el = box.current?.querySelector('input');
    if (el?.value && given.value === '') given.onChange?.({ target: el, currentTarget: el } as ChangeEvent<HTMLInputElement>);
  });
  useEffect(() => early(), []);
  return (
    <FieldShell id={id} label={label} help={help} error={error}>
      <div ref={box} className="relative">
        {icon && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted [&>svg]:h-4 [&>svg]:w-4">{icon}</span>}
        <input {...rest} ref={ref} id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : help ? `${id}-help` : undefined} className={`${CONTROL} ${big ? 'h-12 text-base!' : 'h-10'} ${icon ? 'pl-9' : ''} ${end ? 'pr-12' : ''} ${className}`} />
        {end && <span className="absolute inset-y-0 right-1.5 flex items-center">{end}</span>}
      </div>
    </FieldShell>
  );
});

/** A password, with an eye to see what was typed. */
export function PasswordInput(props: Omit<Parameters<typeof Input>[0], 'type' | 'end' | 'ref'>) {
  const [show, setShow] = useState(false);
  const Icon = show ? EyeOff : Eye;
  return (
    <Input {...props} type={show ? 'text' : 'password'} autoCapitalize="none" spellCheck={false}
      end={<button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="flex h-9 w-9 items-center justify-center rounded-ctl text-muted outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-brand"><Icon className="h-[18px] w-[18px]" /></button>} />
  );
}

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

/** One of a few big choices that leads straight on: press it and the next step comes. */
export function ChoiceCard({ icon, title, chosen, onClick, children }: { icon: ReactNode; title: string; chosen?: boolean; onClick: () => void; children?: ReactNode }) {
  return (
    <button type="button" aria-pressed={!!chosen} onClick={onClick} className={`group flex w-full items-center gap-4 rounded-ctl border p-4 text-left outline-none transition hover:border-brand hover:bg-brand-soft focus-visible:ring-2 focus-visible:ring-brand ${chosen ? 'border-brand bg-brand-soft' : 'border-edge bg-surface'}`}>
      <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-ctl bg-brand-soft text-brand transition group-hover:scale-105">{icon}</span>
      <span className="min-w-0"><span className="block font-medium text-fg">{title}</span>{children && <span className="mt-0.5 block text-sm text-muted">{children}</span>}</span>
    </button>
  );
}
