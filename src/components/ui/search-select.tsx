/**
 * Pick one record from a list that can grow long. The field opens a panel with a search box and at most 30 choices.
 *   SearchSelect  the API searches as letters are typed (`url`), so the whole list is never loaded.
 *   ListSelect    the same look for short lists already in the browser (branches, roles, units…).
 * Fixed choices (status, type) stay a plain Select.
 */
'use client';
import { Check, ChevronsUpDown, Search } from 'lucide-react';
import { FocusEvent, KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useDebounced } from '@/lib/records';
import { CONTROL, FieldShell } from './form';

const LIMIT = 30;

export interface Option {
  id: string;
  label: string;
  note?: string;
}

interface Look {
  label: string;
  /** For filters: the label is only read out, not shown. */
  hideLabel?: boolean;
  /** Adds a first choice that clears the value, e.g. "All products". */
  none?: string;
  /** What the search looks at, e.g. "Search name or phone". */
  placeholder?: string;
  /** Said when there is nothing to choose from at all. */
  empty?: string;
  help?: string;
  required?: boolean;
  disabled?: boolean;
}

interface Source<O extends Option> {
  /** The list address for a search text, e.g. (q) => `/products?search=${q}`. The text is already URL-safe; the limit is added here. */
  url?: (q: string) => string;
  toOption?: (row: any) => O;
  /** Or the choices themselves. */
  options?: O[];
}

export function SearchSelect<O extends Option>({ label, hideLabel, none, value, onChange, url, toOption, options: local, placeholder = 'Search', empty = 'Nothing to choose from yet.', help, required, disabled }: Look & Source<O> & {
  value: Option | null;
  onChange: (o: O | null) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [at, setAt] = useState(0);
  const [got, setGot] = useState<{ address: string; rows: any[]; more: boolean; error: string }>();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const settled = useDebounced(typed).trim();
  const path = url?.(encodeURIComponent(settled));
  const address = path && `${path}${path.includes('?') ? '&' : '?'}limit=${LIMIT}`;

  useEffect(() => {
    if (!open || !address) return;
    let current = true;
    api(address)
      .then((r) => {
        const rows = Array.isArray(r) ? r : r.data;
        if (current) setGot({ address, rows, more: r.total === undefined ? rows.length >= LIMIT : r.total > rows.length, error: '' });
      })
      .catch((e) => current && setGot({ address, rows: [], more: false, error: e.message }));
    return () => {
      current = false;
    };
  }, [open, address]);

  const words = typed.trim().toLowerCase();
  const matching = local?.filter((o) => `${o.label} ${o.note ?? ''}`.toLowerCase().includes(words));
  const fetched = got?.address === address && typed.trim() === settled ? got : undefined;
  const ready = !!matching || !!fetched;
  const error = fetched?.error ?? '';
  const found: O[] = matching ? matching.slice(0, LIMIT) : (fetched?.rows ?? []).map((r) => toOption!(r));
  const more = matching ? matching.length > LIMIT : !!fetched?.more;
  // null is the "none" choice; it steps aside while searching.
  const options: (O | null)[] = none && ready && !words ? [null, ...found] : found;

  useEffect(() => {
    if (open) panel.current?.scrollIntoView({ block: 'nearest' });
  }, [open, ready]);
  useEffect(() => {
    if (open) document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, at, id]);

  const show = (text = '') => {
    setTyped(text);
    setAt(0);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const pick = (o: O | null) => {
    onChange(o);
    close();
  };
  const buttonKeys = (e: KeyboardEvent) => {
    const letter = e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (open || !(letter || e.key === 'ArrowDown' || e.key === 'ArrowUp')) return;
    e.preventDefault();
    show(letter ? e.key : '');
  };
  const searchKeys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setAt((n) => Math.max(0, Math.min(options.length - 1, n + (e.key === 'ArrowDown' ? 1 : -1))));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (at < options.length) pick(options[at]);
    } else if (e.key === 'Escape') {
      e.stopPropagation(); // close the list, not the drawer around it
      close();
    }
  };
  const left = (e: FocusEvent) => {
    if (!box.current?.contains(e.relatedTarget)) setOpen(false);
  };

  return (
    <FieldShell id={id} label={hideLabel ? undefined : label} help={help}>
      <div ref={box} className="relative" onBlur={left}>
        <button
          ref={button}
          id={id}
          type="button"
          role="combobox"
          aria-label={hideLabel ? label : undefined}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-required={required}
          aria-describedby={help ? `${id}-help` : undefined}
          disabled={disabled}
          onClick={() => (open ? close() : show())}
          onKeyDown={buttonKeys}
          className={`${CONTROL} flex h-10 items-center gap-2 text-left`}
        >
          <span className={`min-w-0 flex-1 truncate ${value ? '' : 'text-muted'}`}>{value?.label || none || 'Choose…'}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted" />
        </button>
        {/* Lets the browser say "fill in this field" when a required choice is missing. */}
        {required && !disabled && <input tabIndex={-1} aria-hidden required value={value?.id ?? ''} onChange={() => null} onFocus={() => button.current?.focus()} className="pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-0" />}
        {open && (
          <div ref={panel} data-dropdown className="panel absolute inset-x-0 z-20 mt-1 min-w-56 scroll-mb-24 overflow-hidden !bg-[linear-gradient(var(--surface),var(--surface)),linear-gradient(var(--bg),var(--bg))] text-sm">
            <div className="relative border-b border-line p-2">
              <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                autoFocus
                type="text"
                role="searchbox"
                aria-label={`Search: ${label}`}
                aria-controls={`${id}-list`}
                aria-activedescendant={at < options.length ? `${id}-${at}` : undefined}
                autoComplete="off"
                maxLength={100}
                placeholder={placeholder}
                value={typed}
                onChange={(e) => { setTyped(e.target.value); setAt(0); }}
                onKeyDown={searchKeys}
                className={`${CONTROL} h-9 pl-9`}
              />
            </div>
            <ul id={`${id}-list`} role="listbox" aria-label={`${label} choices`} className="max-h-60 overflow-y-auto p-1.5">
              {options.map((o, i) => (
                <li key={o?.id ?? 'none'} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)} className={`flex cursor-pointer items-center gap-2 rounded-ctl px-3 py-2 text-fg ${i === at ? 'bg-brand-soft' : ''}`}>
                  <span className="min-w-0 flex-1">
                    {o?.label ?? none}
                    {o?.note && <span className="block text-xs text-muted">{o.note}</span>}
                  </span>
                  {(o?.id ?? '') === (value?.id ?? '') && <Check aria-hidden className="h-4 w-4 shrink-0" />}
                </li>
              ))}
            </ul>
            <p role="status" className={`px-4 text-xs ${error ? 'text-bad' : 'text-muted'} ${!ready || error || more || !found.length ? 'pb-2.5' : ''}`}>
              {!ready ? 'Searching…' : error || (more ? `Showing the first ${LIMIT}. Type to find others.` : found.length ? '' : words ? 'No match.' : empty)}
            </p>
          </div>
        )}
      </div>
    </FieldShell>
  );
}

/** A SearchSelect over a list already loaded; works with the ID alone ('' = nothing chosen). */
export function ListSelect({ options, value, onChange, ...look }: Look & { options: Option[]; value: string; onChange: (id: string) => void }) {
  return <SearchSelect {...look} options={options} value={options.find((o) => o.id === value) ?? null} onChange={(o) => onChange(o?.id ?? '')} />;
}
