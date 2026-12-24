/** The same figures per product, customer, branch, warehouse or reason. Choosing a figure sorts by it. */
'use client';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { withQuery } from '@/components/command/data';
import { ExportButton } from '@/components/exports/export-button';
import { useGet } from '@/components/platform/types';
import { Button, DataTable, EmptyState, ListSelect, Notice, Panel, Tabs } from '@/components/ui';
import { change, num } from '@/lib/format';
import { ListOf, Measure, MEASURES, Rank, RankRow, useFigure } from './types';

const NAME: Record<ListOf, [one: string, tab: string]> = { products: ['Product', 'Products'], customers: ['Customer', 'Customers'], branches: ['Branch', 'Branches'], warehouses: ['Warehouse', 'Warehouses'], reasons: ['Reason', 'Reasons'] };

const FIRST = 10;

export function Change({ now, before, goodWhen }: { now: number; before: number; goodWhen: 'up' | 'down' }) {
  const c = change(now, before);
  if (c === null) return <span className="text-xs text-muted">{now && !before ? 'new' : ''}</span>;
  if (!c) return <span className="text-xs text-muted">same</span>;
  const Icon = c > 0 ? ArrowUpRight : ArrowDownRight;
  return <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${(c > 0) === (goodWhen === 'up') ? 'text-ok' : 'text-bad'}`}><Icon aria-hidden className="h-3 w-3" />{Math.abs(c) > 999 ? '999+' : Math.abs(c)}%<span className="sr-only">{c > 0 ? ' more' : ' less'} than before</span></span>;
}

export function SideBySide({ lists, show, first, filters, comparable }: { comparable: boolean; lists: ListOf[]; /** The figures worth a column here. */ show: Measure[]; first?: Measure; filters: Record<string, string> }) {
  const { say } = useFigure();
  const [of, setOf] = useState<ListOf>(lists[0]);
  const [sort, setSort] = useState<string>(first ?? '');
  const { data: r, error, loading } = useGet<Rank>(withQuery('/analytics/rank', { ...filters, of, ...(sort && { sort }) }));
  const [all, setAll] = useState(false);
  if (!lists.length) return null;
  const by = r?.by ?? null;
  const shown = r ? r.columns.filter((m) => m === by || (show.includes(m) && r.data.some((x) => x[m]))) : show.slice(0, 4);
  return (
    <Panel pad={false} title="Side by side" action={<ExportButton list="analytics-list" filters={{ ...filters, of, sort }} count={r?.total} />}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 sm:px-5">
        {lists.length > 1 ? <Tabs value={of} onChange={setOf} items={lists.map((l) => ({ value: l, label: NAME[l][1] }))} /> : <span />}
        {r && r.columns.length > 1 && <div className="w-56"><ListSelect label="Sorted by" options={r.columns.map((m) => ({ id: m, label: MEASURES[m][0] }))} value={by ?? ''} onChange={setSort} /></div>}
      </div>
      {error ? <div className="p-5"><Notice>{error}</Notice></div> : (
        <DataTable<RankRow>
          rows={all ? r?.data : r?.data.slice(0, FIRST)} loading={loading} rowKey={(x) => x.id}
          columns={[
            { key: 'name', header: NAME[of][0], cell: (x) => <span className="block max-w-[16rem] truncate" title={x.name}>{x.name}</span> },
            ...(by ? [{ key: by, header: MEASURES[by][0], align: 'right' as const, cell: (x: RankRow) => <b className="font-semibold">{say(by, x[by] ?? 0)}</b> }, ...(comparable ? [{ key: 'change', header: 'Change', align: 'right' as const, cell: (x: RankRow) => <Change now={x[by] ?? 0} before={x.before} goodWhen={MEASURES[by][2]} /> }] : [])] : []),
            ...shown.filter((m) => m !== by).map((m) => ({ key: m, header: MEASURES[m][0], align: 'right' as const, cell: (x: RankRow) => say(m, x[m] ?? 0) })),
          ]}
          empty={<EmptyState title="Nothing in this period">Choose a longer one, or another branch.</EmptyState>}
        />
      )}
      {r && r.data.length > FIRST && <div className="border-t border-line px-5 py-2 text-center"><Button size="sm" variant="ghost" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${num(r.data.length)}`}</Button></div>}
      {all && r && r.total > r.data.length && <p className="border-t border-line px-5 py-3 text-xs text-muted">The first {r.data.length} of {r.total}. The file holds up to 200.</p>}
    </Panel>
  );
}
