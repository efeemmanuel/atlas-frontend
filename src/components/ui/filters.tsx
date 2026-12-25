/**
 * Filters for every list, one look everywhere:
 *   useUrlFilters  the filters live in the address, so a filtered list can be bookmarked or shared
 *   Toolbar        search on the left, Filters / sort / saved views on the right
 *   QuickFilters   chips with counts (All 19 · Overdue 4 · Due today 2)
 *   FilterDrawer   the full set, grouped, with Reset / Cancel / Apply
 *   ActiveFilters  what is applied, each removable, and Clear all
 *   SavedViews     name a filter set, make it the default, pick it later (kept per person, on this device)
 */
'use client';
import { ArrowUpDown, Bookmark, Check, LayoutGrid, RotateCcw, Rows3, Search, SlidersHorizontal, Star, Trash2, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { setListView, useListView } from '@/lib/list-view';
import { useDebounced } from '@/lib/records';
import { useUserId } from '@/lib/session';
import { Button } from './button';
import { CONTROL } from './form';
import { Drawer, Menu } from './overlay';

export type Values = Record<string, string>;

const viewsKey = (user: string, list: string) => `atlas.views.${user}.${list}`;
interface View { name: string; values: Values; isDefault?: boolean }
const readViews = (key: string): View[] => {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]');
  } catch {
    return [];
  }
};

/**
 * Filter values from the address. `defaults` names every filter the list knows ('' = off).
 * `list` names the list for saved views; its default view applies when the address has no filters.
 */
export function useUrlFilters<K extends string>(defaults: Record<K, string>, list?: string) {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const userId = useUserId();
  const keys = Object.keys(defaults) as K[];
  const values = useMemo(() => Object.fromEntries(keys.map((k) => [k, params.get(k) ?? defaults[k]])) as Record<K, string>, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  const write = (next: Record<K, string>) => {
    const q = new URLSearchParams();
    for (const k of keys) if (next[k] && next[k] !== defaults[k]) q.set(k, next[k]);
    const str = q.toString();
    router.replace(str ? `${path}?${str}` : path, { scroll: false });
  };
  const set = (changes: Partial<Record<K, string>>) => write({ ...values, ...changes } as Record<K, string>);
  const reset = (keep: K[] = []) => write({ ...defaults, ...Object.fromEntries(keep.map((k) => [k, values[k]])) } as Record<K, string>);

  // A saved default view, the first time the list opens with nothing in the address.
  useEffect(() => {
    if (!list || keys.some((k) => params.has(k))) return;
    const def = readViews(viewsKey(userId, list)).find((v) => v.isDefault);
    if (def) write({ ...defaults, ...def.values } as Record<K, string>);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** How many filters differ from the defaults (search and the listed keys left out). */
  const count = (ignore: K[] = []) => keys.filter((k) => !ignore.includes(k) && values[k] !== defaults[k]).length;
  return { values, set, reset, count, defaults };
}

/** The search box; writes to the address once typing pauses. */
export function SearchBox({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label?: string }) {
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    setText(value);
  }
  const settled = useDebounced(text, 350);
  useEffect(() => {
    if (settled.trim() !== value) onChange(settled.trim());
  }, [settled]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="relative min-w-0 flex-1 sm:max-w-md">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input type="search" aria-label={label ?? placeholder} placeholder={placeholder} maxLength={100} value={text} onChange={(e) => setText(e.target.value)} className={`${CONTROL} h-10 pl-9`} />
    </div>
  );
}

/** Search on the left; actions (Filters, sort, views, export) on the right, and the switch between a table and tiles (tiles={false} for what isn't a DataTable). */
export function Toolbar({ search, children, tiles = true }: { search?: ReactNode; children?: ReactNode; tiles?: boolean }) {
  const view = useListView();
  return (
    <div className="toolbar flex flex-wrap items-center gap-2 p-4 pb-3">
      {search}
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {children}
        {tiles && (
          <button type="button" onClick={() => setListView(view === 'tiles' ? 'table' : 'tiles')} title={view === 'tiles' ? 'Show as a table' : 'Show as tiles'} aria-label={view === 'tiles' ? 'Show as a table' : 'Show as tiles'} className="hidden h-10 w-10 items-center justify-center rounded-ctl border border-edge bg-surface text-fg transition hover:bg-surface-2 md:inline-flex">
            {view === 'tiles' ? <Rows3 className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  );
}

export function FilterButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`inline-flex h-10 items-center gap-2 rounded-ctl border px-3.5 text-sm font-medium transition hover:bg-surface-2 ${count ? 'border-brand bg-brand-soft text-fg' : 'border-edge bg-surface text-fg'}`}>
      <SlidersHorizontal className="h-4 w-4" />
      Filters
      {count > 0 && <span className="rounded-full bg-brand px-1.5 text-[11px] font-semibold text-brand-fg">{count}</span>}
    </button>
  );
}

export function SortMenu({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <label className="relative inline-flex h-10 items-center rounded-ctl border border-edge bg-surface text-sm text-fg hover:bg-surface-2">
      <ArrowUpDown className="pointer-events-none absolute left-3 h-4 w-4 text-muted" />
      <span className="sr-only">Sort by</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-full cursor-pointer bg-transparent pl-9 font-medium outline-none">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

type ChipTone = 'bad' | 'warn' | 'info';
const CHIP_TONE: Record<ChipTone, string> = { bad: 'text-bad border-bad/30 bg-bad/8', warn: 'text-warn border-warn/30 bg-warn/8', info: 'text-info border-info/30 bg-info/8' };

/** Chips with counts above a list. One is active at a time. */
export function QuickFilters({ value, onChange, items }: { value: string; onChange: (v: string) => void; items: { value: string; label: string; count?: number | null; tone?: ChipTone }[] }) {
  return (
    <div role="radiogroup" aria-label="Quick filters" className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3">
      {items.map((i) => {
        const on = value === i.value;
        return (
          <button
            type="button"
            key={`v:${i.value}`}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(i.value)}
            className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-[13px] font-medium transition ${on ? 'border-fg bg-fg text-bg' : i.tone && i.count ? CHIP_TONE[i.tone] : 'border-edge bg-surface text-fg hover:bg-surface-2'}`}
          >
            {i.label}
            {i.count != null && <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${on ? 'bg-bg/20' : 'bg-surface-2 text-fg'}`}>{i.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Applied filters as removable tags. */
export function ActiveFilters({ items, onClear }: { items: { key: string; label: string; onRemove: () => void }[]; onClear: () => void }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-line bg-surface-2/40 px-4 py-2.5">
      <span className="text-xs font-medium text-muted">Filtered by</span>
      {items.map((i) => (
        <span key={i.key} className="inline-flex items-center gap-1 rounded-full border border-edge bg-surface py-0.5 pl-2.5 pr-1 text-xs font-medium text-fg">
          {i.label}
          <button type="button" onClick={i.onRemove} aria-label={`Remove ${i.label}`} className="rounded-full p-0.5 text-muted hover:bg-surface-2 hover:text-fg"><X className="h-3 w-3" /></button>
        </span>
      ))}
      <button type="button" onClick={onClear} className="ml-1 text-xs font-medium text-brand hover:underline">Clear all</button>
    </div>
  );
}

/**
 * The full filter set, in a panel from the right. Changes are a draft until Apply.
 * children gets the draft and a setter; build it from FilterSection, Field controls and ChoiceChips.
 */
export function FilterDrawer({ open, onClose, eyebrow, values, defaults, onApply, children }: {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  values: Values;
  defaults: Values;
  onApply: (v: Values) => void;
  children: (draft: Values, set: (c: Values) => void) => ReactNode;
}) {
  const [draft, setDraft] = useState(values);
  const [openedWith, setOpenedWith] = useState<Values | null>(null);
  if (open && openedWith !== values) {
    setOpenedWith(values);
    setDraft(values);
  }
  const set = (c: Values) => setDraft((d) => ({ ...d, ...c }));
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={eyebrow ? `${eyebrow} filters` : 'Filters'}
      footer={
        <div className="flex w-full items-center">
          <button type="button" onClick={() => setDraft({ ...defaults, q: values.q ?? '' })} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-fg"><RotateCcw className="h-4 w-4" /> Reset</button>
          <div className="ml-auto flex gap-2">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button onClick={() => { onApply(draft); onClose(); }}>Apply</Button>
          </div>
        </div>
      }
    >
      <div className="-mx-5 -my-4 divide-y divide-line">{children(draft, set)}</div>
    </Drawer>
  );
}

export function FilterSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="px-5 py-5">
      <h3 className="text-sm font-semibold text-fg">{title}</h3>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/** Pill choices inside a filter section (one at a time). Spans both columns. */
export function ChoiceChips({ value, onChange, items, label }: { value: string; onChange: (v: string) => void; items: { value: string; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2 sm:col-span-2">
      {items.map((i) => (
        <button type="button" key={`v:${i.value}`} role="radio" aria-checked={value === i.value} onClick={() => onChange(i.value)}
          className={`rounded-ctl border px-3.5 py-2 text-sm font-medium transition ${value === i.value ? 'border-fg bg-fg text-bg' : 'border-edge bg-surface text-fg hover:bg-surface-2'}`}>
          {i.label}
        </button>
      ))}
    </div>
  );
}

/** Several choices at once (stored comma separated). Spans both columns. */
export function MultiChips({ value, onChange, items, label }: { value: string; onChange: (v: string) => void; items: { value: string; label: string }[]; label: string }) {
  const on = new Set(value ? value.split(',') : []);
  const toggle = (v: string) => {
    const next = new Set(on);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    onChange(items.map((i) => i.value).filter((x) => next.has(x)).join(','));
  };
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2 sm:col-span-2">
      {items.map((i) => (
        <button type="button" key={i.value} aria-pressed={on.has(i.value)} onClick={() => toggle(i.value)}
          className={`inline-flex items-center gap-1.5 rounded-ctl border px-3 py-2 text-sm font-medium transition ${on.has(i.value) ? 'border-brand bg-brand-soft text-fg' : 'border-edge bg-surface text-fg hover:bg-surface-2'}`}>
          {on.has(i.value) && <Check className="h-3.5 w-3.5 text-brand" />}
          {i.label}
        </button>
      ))}
    </div>
  );
}

/** Saved filter sets for one list, kept per person on this device. */
export function SavedViews({ list, values, onPick }: { list: string; values: Values; onPick: (v: Values) => void }) {
  const userId = useUserId();
  const key = viewsKey(userId, list);
  const [views, setViews] = useState<View[]>(() => readViews(key));
  const [name, setName] = useState('');
  const save = (next: View[]) => {
    localStorage.setItem(key, JSON.stringify(next));
    setViews(next);
  };
  const current = views.find((v) => JSON.stringify(v.values) === JSON.stringify(values));
  return (
    <Menu
      trigger={() => (
        <button type="button" className="inline-flex h-10 items-center gap-2 rounded-ctl border border-edge bg-surface px-3.5 text-sm font-medium text-fg hover:bg-surface-2">
          <Bookmark className="h-4 w-4" />
          <span className="max-w-32 truncate">{current?.name ?? 'Views'}</span>
        </button>
      )}
    >
      <div className="w-72" onClick={(e) => e.stopPropagation()}>
        <p className="px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted">Saved views</p>
        {views.length === 0 && <p className="px-2 py-2 text-sm text-muted">None yet. Filter the list, then save it here.</p>}
        {views.map((v) => (
          <div key={v.name} className="group flex items-center gap-1 rounded-ctl px-1 hover:bg-surface-2">
            <button type="button" onClick={() => onPick(v.values)} className="flex min-w-0 flex-1 items-center gap-2 px-1 py-2 text-left text-sm text-fg">
              {current?.name === v.name ? <Check className="h-4 w-4 shrink-0 text-brand" /> : <span className="w-4" />}
              <span className="truncate">{v.name}</span>
              {v.isDefault && <span className="rounded-full bg-brand-soft px-1.5 text-[10px] font-medium text-fg">Default</span>}
            </button>
            <button type="button" title={v.isDefault ? 'Stop using as default' : 'Open this view by default'} aria-label="Default view" onClick={() => save(views.map((x) => ({ ...x, isDefault: x.name === v.name ? !v.isDefault : false })))} className="rounded p-1.5 text-muted hover:text-fg">
              <Star className={`h-3.5 w-3.5 ${v.isDefault ? 'fill-current text-warn' : ''}`} />
            </button>
            <button type="button" title="Delete view" aria-label={`Delete ${v.name}`} onClick={() => save(views.filter((x) => x.name !== v.name))} className="rounded p-1.5 text-muted hover:text-bad"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        ))}
        <div className="my-1.5 h-px bg-line" />
        <form className="flex gap-2 p-1" onSubmit={(e) => { e.preventDefault(); const n = name.trim(); if (!n) return; save([...views.filter((v) => v.name !== n), { name: n, values }]); setName(''); }}>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Name this view" aria-label="View name" className={`${CONTROL} h-9`} />
          <Button type="submit" size="sm" className="h-9" disabled={!name.trim()}>Save</Button>
        </form>
      </div>
    </Menu>
  );
}

/** A row of stat cards above a list. */
export function StatStrip({ children }: { children: ReactNode }) {
  return <div className="stats mb-4 grid grid-cols-2 gap-3 max-lg:[&>:nth-child(odd):last-child]:col-span-2 lg:grid-flow-col lg:auto-cols-fr">{children}</div>;
}

/** Initials in a soft circle, for people and companies in lists. */
export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  const letters = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
  return <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-semibold text-fg ${size === 'sm' ? 'h-7 w-7 text-[10px]' : 'h-9 w-9 text-xs'}`}>{letters}</span>;
}

/** Date presets for filter panels, and the from/to they mean. */
export const DATE_PRESETS = [
  { value: '', label: 'Any time' },
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'month', label: 'This month' },
  { value: 'custom', label: 'Custom' },
];
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function presetRange(preset: string, from: string, to: string) {
  const now = new Date();
  const back = (n: number) => isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n));
  if (preset === 'today') return { from: isoDay(now), to: isoDay(now) };
  if (preset === '7d') return { from: back(6), to: isoDay(now) };
  if (preset === '30d') return { from: back(29), to: isoDay(now) };
  if (preset === 'month') return { from: isoDay(new Date(now.getFullYear(), now.getMonth(), 1)), to: isoDay(now) };
  if (preset === 'custom') return { from, to };
  return { from: '', to: '' };
}
export const presetLabel = (preset: string, from: string, to: string) => (preset === 'custom' ? `${from || '…'} to ${to || '…'}` : (DATE_PRESETS.find((d) => d.value === preset)?.label ?? ''));

/** A list's /summary counts; reloads when `deps` change (e.g. after the list reloads). */
export function useSummary<T>(path: string | null, branchId: string, deps: unknown) {
  const [got, setGot] = useState<T>();
  useEffect(() => {
    if (!path) return;
    let live = true;
    import('@/lib/api').then(({ api }) => api<T>(`${path}${branchId ? `?branchId=${branchId}` : ''}`)).then((r) => live && setGot(r), () => {});
    return () => {
      live = false;
    };
  }, [path, branchId, deps]);
  return got;
}
