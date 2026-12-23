/**
 * Data table: one look for every list; empty and loading states are built in.
 * rowHref: a row is a link to its page (Ctrl-click opens a new tab). onRowClick: a row opens a quick look.
 */
'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ReactNode } from 'react';
import { Button } from './button';
import { EmptyState, Skeleton } from './feedback';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  align?: 'left' | 'right';
  className?: string;
}

export function DataTable<T>({ columns, rows, rowKey, rowHref, onRowClick, loading, empty }: { columns: Column<T>[]; rows: T[] | undefined; rowKey: (r: T) => string; rowHref?: (r: T) => string; onRowClick?: (r: T) => void; loading?: boolean; empty?: ReactNode }) {
  const router = useRouter();
  const open = rowHref
    ? (r: T, e: { ctrlKey: boolean; metaKey: boolean }) => (e.ctrlKey || e.metaKey ? window.open(rowHref(r), '_blank') : router.push(rowHref(r)))
    : onRowClick;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs font-medium uppercase tracking-wide text-muted">
            {columns.map((c) => (
              <th key={c.key} scope="col" className={`whitespace-nowrap px-4 py-3 ${c.align === 'right' ? 'text-right' : ''}`}>{c.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading &&
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={i} className="border-b border-line/60">
                {columns.map((c) => <td key={c.key} className="px-4 py-3"><Skeleton className="h-4 w-3/4" /></td>)}
              </tr>
            ))}
          {!loading &&
            rows?.map((r) => (
              <tr
                key={rowKey(r)}
                onClick={open ? (e) => open(r, e) : undefined}
                onKeyDown={onRowClick ? (e) => e.key === 'Enter' && onRowClick(r) : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                className={`border-b border-line/60 last:border-0 ${open ? 'cursor-pointer outline-none hover:bg-surface-2 focus-visible:bg-surface-2' : ''}`}
              >
                {columns.map((c, i) => (
                  <td key={c.key} className={`px-4 py-3 text-fg ${c.align === 'right' ? 'text-right tabular-nums' : ''} ${c.className ?? ''}`}>
                    {/* The first cell holds the real link, for the keyboard, screen readers and new tabs. */}
                    {rowHref && i === 0 ? <Link href={rowHref(r)} onClick={(e) => e.stopPropagation()} className="block rounded-ctl outline-none focus-visible:ring-2 focus-visible:ring-brand">{c.cell(r)}</Link> : c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
      {!loading && rows && rows.length === 0 && (empty ?? <EmptyState title="Nothing here yet" />)}
    </div>
  );
}

/** Page controls under a table. Hidden when everything fits on one page. */
export function Pager({ page, limit, total, onChange }: { page: number; limit: number; total: number; onChange: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages === 1 && page === 1) return null;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-muted">
      <span>Page {page} of {pages} · {total} in total</span>
      <span className="flex gap-1">
        <Button variant="secondary" size="icon" aria-label="Previous page" disabled={page <= 1} onClick={() => onChange(page - 1)} icon={<ChevronLeft className="h-4 w-4" />} />
        <Button variant="secondary" size="icon" aria-label="Next page" disabled={page >= pages} onClick={() => onChange(page + 1)} icon={<ChevronRight className="h-4 w-4" />} />
      </span>
    </nav>
  );
}
