/** Closed processes: how long they take, what goes missing, and where the time and the goods go. */
'use client';
import { ChartPanel, RankBars } from '@/components/charts';
import { withQuery } from '@/components/command/data';
import { ExportButton } from '@/components/exports/export-button';
import { useGet } from '@/components/platform/types';
import { span } from '@/components/processes/types';
import { DataTable, EmptyState, Notice, Panel, Skeleton, StatCard, StatStrip, TextLink } from '@/components/ui';
import { change, num } from '@/lib/format';
import { TabProps } from './types';

interface Totals { closed: number; days: number | null; counts: number; recounted: number; approveHours: number | null; came?: number; missing?: number; short?: number; share?: number | null }
interface Template { id: string; name: string; closed: number; days: number | null; came?: number; missing?: number; share?: number | null }
interface Figures {
  comparable: boolean; amounts: boolean; now: Totals; before: Totals | null; templates: Template[];
  steps: { process: string; processId: string; step: string; times: number; minutes: number; planned: number | null }[];
  places: { id: string; name: string; counts: number; short: number; missing: number }[] | null;
}
const one = (n: number) => num(Math.round(n * 10) / 10);
const days = (n: number | null | undefined) => (n == null ? 'None yet' : `${one(n)} ${one(n) === '1' ? 'day' : 'days'}`);
const share = (n: number | null | undefined) => (n == null ? 'None yet' : `${one(n * 100)}%`);

export function ProcessesTab({ filters }: TabProps) {
  const { data: f, error } = useGet<Figures>(withQuery('/analytics/processes', filters));
  if (error) return <Notice>{error}</Notice>;
  if (!f) return <Panel><Skeleton className="h-52 w-full" /></Panel>;
  if (!f.now.closed) return <Panel><EmptyState title="No process was closed in this period">Figures come from closed processes only, so nobody who still counts learns a number here. Choose a longer period, or close a finished process.</EmptyState></Panel>;
  const [n, b] = [f.now, f.before];
  const card = (now?: number | null, was?: number | null, say: (x: number | null | undefined) => string = (x) => num(x ?? 0)) => ({ value: say(now), change: b && now != null && was ? change(now, was) : null, hint: b && was != null ? `was ${say(was)}` : undefined });
  return (
    <div className="space-y-4">
      <StatStrip>
        <StatCard label="Closed" goodWhen="up" {...card(n.closed, b?.closed)} />
        <StatCard label="Usually takes" about="From opening a process to closing it. Half of them took less, half took longer." goodWhen="down" {...card(n.days, b?.days, days)} />
        {f.amounts && <StatCard label="Missing of what came in" about="Units found missing at counts and on arrival, out of all units that came in. Goods already short when they came in are left out." goodWhen="down" {...card(n.share, b?.share, share)} />}
        <StatCard label="Counted again" about="Counts that whoever approves sent back to be counted once more." goodWhen="down" {...card(n.recounted, b?.recounted)} />
      </StatStrip>
      {n.approveHours !== null && n.approveHours >= 12 && <Notice tone="warn">A count usually waits {span(n.approveHours * 60)} before somebody approves it. Until then stock is not right.</Notice>}
      {f.amounts && !!n.short && <Notice tone="info">{num(n.short)} units were already short when goods came in. Those are not in the missing figures.</Notice>}
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartPanel title="Where the time goes" subtitle="how long each step usually takes; steps done at least three times" table={{ headers: ['Step', 'Process', 'Usually takes', 'Template says', 'Times'], rows: f.steps.map((x) => [x.step, x.process, span(x.minutes), x.planned ? span(x.planned) : 'not set', x.times]) }}>
          {f.steps.length ? <RankBars format={(m) => span(m)} rows={f.steps.map((x) => ({ name: f.templates.length > 1 ? `${x.step} (${x.process})` : x.step, value: x.minutes, note: `${num(x.times)} times${x.planned ? `, the template says ${span(x.planned)}` : ''}` }))} />
            : <p className="py-6 text-center text-sm text-muted">Not enough data yet.</p>}
        </ChartPanel>
        {f.places && (
          <ChartPanel title="Where goods go missing" subtitle="units short at counts, per warehouse. It does not say where they went" table={{ headers: ['Warehouse', 'Units missing', 'Counts', 'Came up short'], rows: f.places.map((x) => [x.name, num(x.missing), x.counts, x.short]) }}>
            {f.places.some((x) => x.missing) ? <RankBars format={num} rows={f.places.filter((x) => x.missing).map((x) => ({ name: x.name, value: x.missing, note: `${num(x.short)} of ${num(x.counts)} counts came up short` }))} />
              : <p className="py-6 text-center text-sm text-muted">Nothing was missing at any count.</p>}
          </ChartPanel>
        )}
      </div>
      <Panel pad={false} title="Per template" action={<ExportButton list="analytics-processes" filters={filters} count={f.templates.length} />}>
        <DataTable<Template>
          rows={f.templates} rowKey={(t) => t.id} empty={null}
          columns={[
            { key: 'name', header: 'Template', cell: (t) => <TextLink href={`/processes/${t.id}`}>{t.name}</TextLink> },
            { key: 'closed', header: 'Closed', align: 'right', cell: (t) => num(t.closed) },
            { key: 'days', header: 'Usually takes', align: 'right', cell: (t) => days(t.days) },
            ...(f.amounts ? [
              { key: 'came', header: 'Units in', align: 'right' as const, cell: (t: Template) => num(t.came ?? 0) },
              { key: 'missing', header: 'Units missing', align: 'right' as const, cell: (t: Template) => num(t.missing ?? 0) },
              { key: 'share', header: 'Share missing', about: 'Units missing out of the units that came in.', align: 'right' as const, cell: (t: Template) => share(t.share) },
            ] : []),
          ]}
        />
      </Panel>
    </div>
  );
}
