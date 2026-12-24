/** Analytics charts: one figure over time next to the period before, and what the coming weeks may bring. */
'use client';
import { Area, AreaChart, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { axis, ChartPanel, shortDate, short, Tip } from '@/components/charts';
import { EmptyState } from '@/components/ui';
import { day } from '@/lib/format';
import { Ahead, Measure, MEASURES, Overview, pct, Unit, useFigure } from './types';

const EVERY: Record<Unit, string> = { day: 'per day', week: 'per week', month: 'per month', quarter: 'per quarter' };
const grid = <CartesianGrid vertical={false} stroke="var(--line)" />;
/** "3 Mar", "Mar 2026" or "Q1 2026": what one point stands for. */
export const pointName = (d: string, by: Unit) => (by === 'quarter' ? `Q${Math.floor(Number(d.slice(5, 7)) / 3) + 1} ${d.slice(0, 4)}` : by === 'month' ? new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : shortDate(d));

/** This period in the brand colour, the one before as a dashed grey line. */
export function OverTime({ d, of, title, height = 230 }: { d: Overview; of: Measure; title?: string; height?: number }) {
  const { say } = useFigure();
  const f = (n: number) => say(of, n);
  // Lined up by place: the first day next to the first day.
  const rows = d.rows.map((r, i) => ({ at: pointName(r.date, d.by), now: r[of] ?? 0, was: d.was[i]?.[of] ?? null }));
  const some = rows.some((r) => r.now || r.was);
  return (
    <ChartPanel title={title ?? MEASURES[of][0]} subtitle={EVERY[d.by]} table={{ headers: ['From', 'This period', 'Before'], rows: rows.map((r) => [r.at, f(r.now), r.was === null ? '' : f(r.was)]) }}>
      {some ? (
        <ResponsiveContainer width="100%" height={height}>
          <AreaChart data={rows} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
            <defs><linearGradient id={`an-${of}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--brand)" stopOpacity={0.3} /><stop offset="100%" stopColor="var(--brand)" stopOpacity={0} /></linearGradient></defs>
            {grid}
            <XAxis dataKey="at" {...axis} minTickGap={24} />
            <YAxis {...axis} width={62} allowDecimals={false} tickFormatter={(n: number) => short(f(n))} />
            <Tooltip content={<Tip format={f} />} cursor={{ stroke: 'var(--muted)', strokeDasharray: '3 3' }} />
            <Legend iconType="plainline" iconSize={16} wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }} formatter={(v) => <span className="text-muted">{v}</span>} />
            <Area type="monotone" dataKey="was" name="Before" stroke="var(--muted)" strokeWidth={1.5} strokeDasharray="4 4" fill="none" activeDot={{ r: 4 }} connectNulls isAnimationActive={false} />
            <Area type="monotone" dataKey="now" name="This period" stroke="var(--brand)" strokeWidth={2} fill={`url(#an-${of})`} dot={rows.length === 1 && { r: 4 }} activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--surface)' }} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      ) : <EmptyState title="Nothing in this period">Choose a longer one, or another branch.</EmptyState>}
    </ChartPanel>
  );
}

const WAY = {
  recent: 'It goes by the last six weeks, which came closest.',
  direction: 'It follows the direction of the last twelve weeks, which came closest.',
  year: 'It follows the same weeks last year, made bigger or smaller by how business is now.',
};

export function AheadChart({ a, of, action }: { a: Ahead; of: Measure; action?: React.ReactNode }) {
  const { say } = useFigure();
  const f = (n: number) => say(of, n);
  const past = (a.history ?? []).map((h) => ({ at: shortDate(h.date), past: h.value as number | undefined, next: undefined as number | undefined, room: undefined as [number, number] | undefined }));
  const coming = a.forecast?.enough ? a.forecast.next : [];
  if (!a.forecast?.enough) {
    const w = a.forecast;
    return (
      <ChartPanel title={`${MEASURES[of][0]} ahead`} subtitle="per week" action={action} table={{ headers: ['Week from', MEASURES[of][0]], rows: past.map((p) => [p.at, f(p.past!)]) }}>
        <EmptyState title="Not enough data yet">
          {w && w.weeks >= w.needed ? 'Too many of the past weeks had nothing in them to say what comes next.' : `Atlas needs ${w?.needed ?? 8} whole weeks before it says anything about the future. There ${w?.weeks === 1 ? 'is 1' : `are ${w?.weeks ?? 0}`} so far.`} A guess now would only look like knowledge.
        </EmptyState>
      </ChartPanel>
    );
  }
  // The line goes on from the last known week.
  if (past.length) Object.assign(past[past.length - 1], { next: past[past.length - 1].past, room: [past[past.length - 1].past, past[past.length - 1].past] });
  const rows = [...past, ...coming.map((n) => ({ at: shortDate(n.date), past: undefined, next: n.value, room: [n.low, n.high] as [number, number] }))];
  const total = coming.reduce((t, n) => t + n.value, 0);
  return (
    <ChartPanel title={`${MEASURES[of][0]} ahead`} subtitle="per week" action={action} table={{ headers: ['Week from', 'Expected', 'At least', 'At most'], rows: coming.map((n) => [day(n.date), f(n.value), f(n.low), f(n.high)]) }}>
      <p className="mb-3 text-sm text-fg">About <b className="font-semibold">{f(Math.round(total))}</b> in the next {coming.length} weeks.</p>
      <ResponsiveContainer width="100%" height={270}>
        <ComposedChart data={rows} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          {grid}
          <XAxis dataKey="at" {...axis} minTickGap={24} />
          <YAxis {...axis} width={62} allowDecimals={false} tickFormatter={(n: number) => short(f(n))} />
          <Tooltip content={<Tip format={(v: number | number[]) => (Array.isArray(v) ? `${f(Math.round(v[0]))} to ${f(Math.round(v[1]))}` : f(Math.round(v)))} />} cursor={{ stroke: 'var(--muted)', strokeDasharray: '3 3' }} />
          <Legend iconSize={14} wrapperStyle={{ fontSize: 12 }} formatter={(v) => <span className="text-muted">{v}</span>} />
          <Area type="monotone" dataKey="room" name="Likely between" stroke="none" fill="var(--brand)" fillOpacity={0.14} isAnimationActive={false} legendType="square" />
          <Line type="monotone" dataKey="past" name="What happened" stroke="var(--brand)" strokeWidth={2} dot={false} isAnimationActive={false} legendType="plainline" />
          <Line type="monotone" dataKey="next" name="Expected" stroke="var(--brand)" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} legendType="plainline" />
        </ComposedChart>
      </ResponsiveContainer>
      <p className="mt-3 text-xs text-muted">{WAY[a.forecast.way]} Tried on {a.forecast.triedOn} past weeks, it was {a.forecast.offBy < 0.01 ? 'right nearly every time' : `off by ${pct(a.forecast.offBy)} on average`}. Worked out from your own records.</p>
    </ChartPanel>
  );
}
