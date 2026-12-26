/**
 * A code, one box per digit: sign-up, sign-in and the code at the door.
 * Under the boxes lies one ordinary field, so pasting, deleting, a code the phone fills in by itself and screen readers all just work.
 */
'use client';
import { ClipboardEvent, useId, useRef, useState } from 'react';
import { FieldShell } from './form';

interface Props {
  label: string;
  length: number;
  value: string;
  onChange: (digits: string) => void;
  /** The last digit was typed (or all were pasted). */
  onFull?: (digits: string) => void;
  help?: string;
  error?: string;
  autoFocus?: boolean;
  disabled?: boolean;
}

export function CodeInput({ label, length, value, onChange, onFull, help, error, autoFocus, disabled }: Props) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [on, setOn] = useState(false);
  const type = (typed: string) => {
    const digits = typed.replace(/\D/g, '').slice(0, length);
    if (digits === value) return;
    onChange(digits);
    if (digits.length === length) onFull?.(digits);
  };
  // What is typed goes to the next empty box; everything selected at once is left alone, so it can be replaced.
  const toEnd = () => { const f = ref.current; if (f && f.selectionStart === f.selectionEnd && f.selectionEnd !== f.value.length) f.setSelectionRange(f.value.length, f.value.length); };
  // A whole code that is pasted takes the place of what was there, also out of a message ("Your code: 123 456").
  const paste = (e: ClipboardEvent) => {
    const digits = e.clipboardData.getData('text').replace(/\D/g, '');
    if (digits.length === length) { e.preventDefault(); type(digits); }
  };
  const next = Math.min(value.length, length - 1);
  return (
    <FieldShell id={id} label={label} help={help} error={error}>
      <div className="relative" style={{ maxWidth: length * 60 }}>
        <div aria-hidden className="grid gap-2" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}>
          {Array.from({ length }, (_, i) => (
            <span key={i} data-box className={`flex h-14 items-center justify-center rounded-ctl border bg-surface text-2xl font-semibold tabular-nums text-fg transition ${error ? 'border-bad' : on && i === next ? 'border-brand ring-2 ring-brand-soft' : value[i] ? 'border-fg/40' : 'border-edge'} ${disabled ? 'opacity-60' : ''}`}>
              {value[i] ?? (on && i === next ? <span className="h-6 w-0.5 animate-pulse rounded bg-brand" /> : '')}
            </span>
          ))}
        </div>
        <input
          ref={ref} id={id} value={value} onChange={(e) => type(e.target.value)} onSelect={toEnd} onPaste={paste} onFocus={() => setOn(true)} onBlur={() => setOn(false)}
          required autoFocus={autoFocus} disabled={disabled} inputMode="numeric" autoComplete="one-time-code" pattern={`\\d{${length}}`} title={`${length} digits`}
          aria-invalid={!!error} aria-describedby={error ? `${id}-err` : help ? `${id}-help` : undefined}
          className="absolute inset-0 h-full w-full cursor-text rounded-ctl bg-transparent text-base text-transparent caret-transparent opacity-0 outline-none"
        />
      </div>
    </FieldShell>
  );
}
