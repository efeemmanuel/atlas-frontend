/**
 * Pick one record from a list too long for a Select: type to search, then click or use the arrow keys.
 * The API does the searching, so it works however many records the business has.
 */
'use client';
import { ChevronsUpDown } from 'lucide-react';
import { KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useDebounced } from '@/lib/records';
import { Input } from './form';

export interface Option {
  id: string;
  label: string;
  note?: string;
}

export function SearchSelect<O extends Option>({ label, hideLabel, none, value, onChange, url, toOption, placeholder = 'Type to search…', help, required, disabled }: {
  label: string;
  /** For filters: the label is only read out, not shown. */
  hideLabel?: boolean;
  /** Adds a first choice that clears the value, e.g. "All products". */
  none?: string;
  value: Option | null;
  onChange: (o: O | null) => void;
  /** The list address for a search text, e.g. (q) => `/products?search=${q}`. The text is already URL-safe. */
  url: (q: string) => string;
  toOption: (row: any) => O;
  placeholder?: string;
  help?: string;
  required?: boolean;
  disabled?: boolean;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [at, setAt] = useState(0);
  const [got, setGot] = useState<{ address: string; rows: any[]; error: string }>();
  const list = useRef<HTMLUListElement>(null);
  const address = url(encodeURIComponent(useDebounced(typed).trim()));

  useEffect(() => {
    if (!open) return;
    let current = true;
    api(address)
      .then((r) => current && setGot({ address, rows: r.data, error: '' }))
      .catch((e) => current && setGot({ address, rows: [], error: e.message }));
    return () => {
      current = false;
    };
  }, [open, address]);

  const ready = got?.address === address ? got : undefined;
  const found: (O | null)[] = (ready?.rows ?? []).map(toOption);
  // null is the "none" choice; it steps aside while searching.
  const options = none && ready && !typed.trim() ? [null, ...found] : found;
  useEffect(() => {
    if (open) list.current?.scrollIntoView({ block: 'nearest' });
  }, [open, ready]);

  const show = () => {
    if (open) return;
    setTyped('');
    setAt(0);
    setOpen(true);
  };
  const pick = (o: O | null) => {
    onChange(o);
    setOpen(false);
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) show();
      else setAt((n) => Math.max(0, Math.min(options.length - 1, n + (e.key === 'ArrowDown' ? 1 : -1))));
    } else if (open && e.key === 'Enter') {
      e.preventDefault();
      if (at < options.length) pick(options[at]);
    } else if (open && e.key === 'Escape') {
      e.stopPropagation(); // close the list, not the drawer around it
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <Input
        label={hideLabel ? undefined : label}
        aria-label={hideLabel ? label : undefined}
        help={help}
        required={required}
        disabled={disabled}
        icon={<ChevronsUpDown />}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && at < options.length ? `${listId}-${at}` : undefined}
        autoComplete="off"
        placeholder={open && value ? value.label : placeholder}
        value={open ? typed : (value?.label ?? '')}
        onClick={show}
        onBlur={() => setOpen(false)}
        onKeyDown={keys}
        onChange={(e) => { setOpen(true); setTyped(e.target.value); setAt(0); }}
      />
      {open && (
        <ul ref={list} id={listId} role="listbox" aria-label={label} className="panel absolute inset-x-0 z-20 mt-1 scroll-mb-24 max-h-60 overflow-y-auto !bg-[color-mix(in_srgb,var(--surface)_100%,var(--bg))] p-1.5 text-sm">
          {options.map((o, i) => (
            <li key={o?.id ?? 'none'} id={`${listId}-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onMouseDown={(e) => { e.preventDefault(); pick(o); }} className={`cursor-pointer rounded-ctl px-3 py-2 text-fg ${i === at ? 'bg-brand-soft' : ''}`}>
              {o?.label ?? none}
              {o?.note && <span className="block text-xs text-muted">{o.note}</span>}
            </li>
          ))}
          {!options.length && <li className={`px-3 py-2 ${ready?.error ? 'text-bad' : 'text-muted'}`}>{!ready ? 'Searching…' : ready.error || 'No match.'}</li>}
        </ul>
      )}
    </div>
  );
}
