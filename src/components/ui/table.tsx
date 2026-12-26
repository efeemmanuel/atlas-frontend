/**
 * Data table: one look for every list; empty and loading states are built in.
 * rowHref: a row is a link to its page (Ctrl-click opens a new tab). onRowClick: a row opens a quick look.
 * On wide screens a list whose rows open something can also show as tiles (lib/list-view.ts); on phones every row is a card.
 */
'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ReactNode } from 'react';
import { useListView } from '@/lib/list-view';
import { InsideLink } from './facts';
import { EmptyState, Skeleton } from './feedback';
import { About } from './tooltip';

export interface Column<T> {
  key: string;
  header: string;
  /** How it is worked out, for a column whose name doesn't say it all. */
  about?: string;
  cell: (row: T) => ReactNode;
  align?: 'left' | 'right';
  className?: string;
  /** Shown on a laptop too, however many columns there are. */
  keep?: boolean;
}

export function DataTable<T>({ columns, rows, rowKey, rowHref, onRowClick, loading, empty }: { columns: Column<T>[]; rows: T[] | undefined; rowKey: (r: T) => string; rowHref?: (r: T) => string; onRowClick?: (r: T) => void; loading?: boolean; empty?: ReactNode }) {
  const router = useRouter();
  const open = rowHref
    ? (r: T, e: { ctrlKey: boolean; metaKey: boolean }) => (e.ctrlKey || e.metaKey ? window.open(rowHref(r), '_blank') : router.push(rowHref(r)))
    : onRowClick;
  // On phones each row is a card: the first column is its title, a status-like last column sits top right.
  const tiles = useListView() === 'tiles' && !!open;
  const [first, ...rest] = columns;
  // Many columns on a laptop: the middle text ones wait for wide screens (phones show all, as cards).
  const minor = (c: Column<T>, i: number) => columns.length > 5 && i >= 3 && !c.keep && c.align !== 'right' && !/status/i.test(c.key) && i < columns.length - 1;
  const hide = (c: Column<T>, i: number) => (minor(c, i) ? 'hidden 2xl:table-cell' : '');
  const corner = rest.length > 1 && /status/i.test(rest[rest.length - 1].key) ? rest[rest.length - 1] : null;
  const body = corner ? rest.slice(0, -1) : rest;
  return (
    <div>
      {/* Wide screens: a quiet table. */}
      {!tiles && <div className="thin-scroll hidden overflow-x-auto md:block">
        <table className="dt w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted">
              {columns.map((c, i) => (
                <th key={c.key} scope="col" className={`${hide(c, i)} whitespace-nowrap border-b border-line px-3 py-2.5 font-medium first:pl-5 last:pr-5 xl:px-4 ${c.align === 'right' ? 'text-right' : ''}`}>{c.header}{c.about && <>{' '}<About text={c.about} /></>}</th>
              ))}
              {open && <th aria-hidden className="w-8 border-b border-line" />}
            </tr>
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: 6 }).map((_, i) => (
                <tr key={i} className="border-b border-line/50">
                  {columns.map((c, i) => <td key={c.key} className={`${hide(c, i)} px-4 py-4 first:pl-5`}><Skeleton className="h-3.5 w-3/4" /></td>)}
                  {open && <td />}
                </tr>
              ))}
            {!loading &&
              rows?.map((r) => (
                <tr
                  key={rowKey(r)}
                  onClick={open ? (e) => open(r, e) : undefined}
                  onKeyDown={onRowClick ? (e) => e.key === 'Enter' && onRowClick(r) : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                  className={`group border-b border-line/50 transition-colors last:border-0 ${open ? 'cursor-pointer outline-none hover:bg-surface-2/60 focus-visible:bg-surface-2/70' : ''}`}
                >
                  {columns.map((c, i) => (
                    <td key={c.key} className={`${hide(c, i)} whitespace-nowrap px-3 py-3.5 first:pl-5 last:pr-5 xl:px-4 ${i === 0 ? 'font-medium text-fg' : 'text-fg/90'} ${c.align === 'right' ? 'text-right tabular-nums' : ''} ${c.className ?? ''}`}>
                      {/* The first cell holds the real link, for the keyboard, screen readers and new tabs. */}
                      {rowHref && i === 0 ? <Link href={rowHref(r)} onClick={(e) => e.stopPropagation()} className="block rounded-ctl outline-none focus-visible:ring-2 focus-visible:ring-brand"><InsideLink value>{c.cell(r)}</InsideLink></Link> : c.cell(r)}
                    </td>
                  ))}
                  {open && <td className="pr-4 text-muted"><ChevronRight className="h-4 w-4 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" /></td>}
                </tr>
              ))}
          </tbody>
        </table>
      </div>}

      {/* Phones and the tiles view: cards, no sideways scrolling. */}
      <ul className={`divide-y divide-line/60 ${tiles ? (rows?.length || loading ? 'tiles' : 'md:hidden') : 'md:hidden'}`}>
        {loading && Array.from({ length: 4 }).map((_, i) => <li key={i} className="space-y-2 p-4"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-3 w-3/4" /></li>)}
        {!loading &&
          rows?.map((r) => {
            const inner = (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 font-medium text-fg">{first.cell(r)}</div>
                  {corner && <div className="shrink-0">{corner.cell(r)}</div>}
                </div>
                {body.length > 0 && (
                  <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                    {body.map((c) => ({ ...c, shown: c.cell(r) })).filter((c) => c.shown !== '—').map((c) => (
                      <div key={c.key} className={c.header ? 'min-w-0' : 'col-span-2 min-w-0'}>
                        {c.header && <dt className="text-muted">{c.header}</dt>}
                        <dd className="tile-value truncate text-fg/90">{c.shown}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </>
            );
            return (
              <li key={rowKey(r)}>
                {rowHref ? (
                  <Link href={rowHref(r)} className="block p-4 outline-none transition-colors active:bg-surface-2 focus-visible:bg-surface-2"><InsideLink value>{inner}</InsideLink></Link>
                ) : onRowClick ? (
                  <button type="button" onClick={() => onRowClick(r)} className="block w-full p-4 text-left outline-none active:bg-surface-2 focus-visible:bg-surface-2">{inner}</button>
                ) : (
                  <div className="p-4">{inner}</div>
                )}
              </li>
            );
          })}
      </ul>
      {!loading && rows && rows.length === 0 && (empty ?? <EmptyState title="Nothing here yet" />)}
    </div>
  );
}

/** Page controls under a table: "Showing 1–20 of 161", numbered pages, and rows per page. */
export function Pager({ page, limit, total, onChange, onLimit }: { page: number; limit: number; total: number; onChange: (page: number) => void; onLimit?: (limit: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (total === 0) return null;
  const nums: (number | '…')[] = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  const btn = 'inline-flex h-8 min-w-8 items-center justify-center rounded-ctl px-2 text-sm font-medium transition outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-40';
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-muted">
      <span>Showing <b className="font-medium text-fg">{(page - 1) * limit + 1}–{Math.min(page * limit, total)}</b> of <b className="font-medium text-fg">{total.toLocaleString()}</b></span>
      <span className="flex items-center gap-1">
        <button type="button" className={`${btn} hover:bg-surface-2`} aria-label="Previous page" disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft className="h-4 w-4" /></button>
        {nums.map((n, i) => n === '…'
          ? <span key={`gap${i}`} className="px-1">…</span>
          : <button type="button" key={n} aria-current={n === page ? 'page' : undefined} onClick={() => onChange(n)} className={`${btn} ${n === page ? 'bg-brand-soft text-brand' : 'text-fg hover:bg-surface-2'}`}>{n}</button>)}
        <button type="button" className={`${btn} hover:bg-surface-2`} aria-label="Next page" disabled={page >= pages} onClick={() => onChange(page + 1)}><ChevronRight className="h-4 w-4" /></button>
      </span>
      {onLimit && (
        <label className="flex items-center gap-2">
          <span className="sr-only">Rows per page</span>
          <select value={limit} onChange={(e) => onLimit(Number(e.target.value))} className="h-8 rounded-ctl border border-edge bg-surface pl-2 text-sm text-fg outline-none">
            {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
          </select>
        </label>
      )}
    </nav>
  );
}
