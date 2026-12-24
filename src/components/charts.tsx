/**
 * Charts (recharts), following our chart rules:
 *   - one measure per chart (never two y-axes)
 *   - a single series uses the brand colour and needs no legend
 *   - on-time vs late use the status colours (good / serious) and always carry a legend label
 *   - thin marks, rounded bar ends, quiet grid, hover tooltip on every chart
 *   - every chart can switch to a table view
 */
'use client';
import { Table2, BarChart3 } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Panel } from './ui';

/** Status colours for charts (validated defaults). */
export const STATUS = { good: '#0aac23', serious: '#f18a59' };

export const axis = { stroke: 'var(--muted)', fontSize: 11, tickLine: false, axisLine: false } as const;
const grid = <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="0" />;

export function Tip({ active, payload, label, format }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="panel solid px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-fg">{/^\d{4}-\d{2}-\d{2}$/.test(String(label)) ? shortDate(String(label)) : label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-muted">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <span className="font-medium text-fg">{format ? format(p.value) : p.value}</span>
        </p>
      ))}
    </div>
  );
}

/** A chart panel with a chart / table switch. */
export function ChartPanel({ title, subtitle, table, children, action }: { title: string; subtitle?: string; table: { headers: string[]; rows: (string | number)[][] }; children: ReactNode; action?: ReactNode }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Panel
      title={<span>{title}{subtitle && <span className="block text-xs font-normal text-muted">{subtitle}</span>}</span>}
      action={
        <div className="flex items-center gap-1">
          {action}
          <button onClick={() => setAsTable(!asTable)} className="rounded-ctl p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label={asTable ? 'Show as chart' : 'Show as table'} title={asTable ? 'Show as chart' : 'Show as table'}>
            {asTable ? <BarChart3 className="h-4 w-4" /> : <Table2 className="h-4 w-4" />}
          </button>
        </div>
      }
    >
      {asTable ? (
        <div className="max-h-64 overflow-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted">{table.headers.map((h) => <th key={h} className="px-2 py-1.5 font-medium">{h}</th>)}</tr></thead>
            <tbody>{table.rows.map((r, i) => <tr key={i} className="border-t border-line/60">{r.map((c, j) => <td key={j} className={`px-2 py-1.5 ${j ? 'text-right tabular-nums' : ''}`}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </Panel>
  );
}

/** Axis ticks stay short: "₦40,000" becomes "₦40K" (the tooltip shows the full amount). */
export const short = (label: string) => label.replace(/([\d,]+)(\.\d+)?/, (m, whole: string) => {
  const n = Number(whole.replace(/,/g, ''));
  return n >= 1000 ? new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n) : m;
});

export const shortDate = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** One measure over time, as a soft area in the brand colour. */
export function TrendArea({ data, dataKey, name, format, height = 220 }: { data: any[]; dataKey: string; name: string; format?: (n: number) => string; height?: number }) {
  const id = `g-${dataKey}`;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--brand)" stopOpacity={0} />
          </linearGradient>
        </defs>
        {grid}
        <XAxis dataKey="date" tickFormatter={shortDate} {...axis} minTickGap={24} />
        <YAxis {...axis} tickFormatter={format ? (n: number) => short(format(n)) : undefined} width={60} allowDecimals={false} />
        <Tooltip content={<Tip format={format} />} cursor={{ stroke: 'var(--muted)', strokeDasharray: '3 3' }} />
        <Area type="monotone" dataKey={dataKey} name={name} stroke="var(--brand)" strokeWidth={2} fill={`url(#${id})`} activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--surface)' }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Deliveries per day, split on time / late (stacked; status colours with a legend). */
export function OnTimeBars({ data, height = 220, name = shortDate }: { data: any[]; height?: number; /** What a point is called when it isn't a day. */ name?: (date: string) => string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barCategoryGap="28%">
        {grid}
        <XAxis dataKey={(r) => name(r.date)} {...axis} minTickGap={24} />
        <YAxis {...axis} allowDecimals={false} width={56} />
        <Tooltip content={<Tip />} cursor={{ fill: 'var(--surface-2)' }} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }} />
        <Bar dataKey="onTime" name="On time" stackId="d" fill={STATUS.good} stroke="var(--surface)" strokeWidth={1} maxBarSize={22} />
        <Bar dataKey="late" name="Late" stackId="d" fill={STATUS.serious} stroke="var(--surface)" strokeWidth={1} radius={[4, 4, 0, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** One count per period (e.g. a month), as bars in the brand colour. */
export function CountBars({ data, dataKey, name, label, height = 220, format }: { data: any[]; dataKey: string; name: string; /** The field with the period's name. */ label: string; height?: number; format?: (n: number) => string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barCategoryGap="28%">
        {grid}
        <XAxis dataKey={label} {...axis} />
        <YAxis {...axis} allowDecimals={false} width={56} tickFormatter={format && ((n) => short(format(n)))} />
        <Tooltip content={<Tip format={format} />} cursor={{ fill: 'var(--surface-2)' }} />
        <Bar dataKey={dataKey} name={name} fill="var(--brand)" radius={[4, 4, 0, 0]} maxBarSize={32} />
      </BarChart>
    </ResponsiveContainer>
  );
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = [...Array(24).keys()];
/** How busy each hour of the week is: the darker, the busier. `day` is 1 (Monday) to 7. */
export function WeekHours({ data, name, strength, say = (n) => `${n} ${name}`, hint = 'Darker is busier. Point at an hour to see its count.' }: {
  data: { day: number; hour: number; count: number }[]; name: string; /** 0 to 1: how dark an hour is. Left out: by its count. */ strength?: (n: number) => number; say?: (n: number) => string; hint?: string;
}) {
  const at = new Map(data.map((d) => [`${d.day}-${d.hour}`, d.count]));
  const top = Math.max(1, ...data.map((d) => d.count));
  const [on, setOn] = useState<{ day: number; hour: number } | null>(null);
  const clock = (h: number) => `${String(h).padStart(2, '0')}:00`;
  return (
    <div onMouseLeave={() => setOn(null)}>
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: '2rem repeat(24, minmax(0, 1fr))' }}>
        {DAYS.map((d, i) => [
          <span key={d} className="self-center text-[11px] text-muted">{d}</span>,
          ...HOURS.map((h) => {
            const n = at.get(`${i + 1}-${h}`) ?? 0;
            return <span key={`${d}${h}`} onMouseEnter={() => setOn({ day: i + 1, hour: h })} className="h-5 rounded-[3px]" style={{ background: n ? `color-mix(in srgb, var(--brand) ${Math.round(20 + (strength ? strength(n) : n / top) * 80)}%, transparent)` : 'color-mix(in srgb, var(--muted) 12%, transparent)' }} />;
          }),
        ])}
        <span />
        {HOURS.map((h) => <span key={h} className="overflow-visible whitespace-nowrap text-[10px] text-muted">{h % 6 === 0 ? h : ''}</span>)}
      </div>
      <p className="mt-2 text-xs text-muted" aria-live="off">{on ? <><b className="font-medium text-fg">{DAYS[on.day - 1]}, {clock(on.hour)}</b>: {say(at.get(`${on.day}-${on.hour}`) ?? 0)}</> : hint}</p>
    </div>
  );
}

/** A ranked list as thin horizontal bars with the value written at the end (e.g. on-time % per driver). */
export function RankBars({ rows, format = (n) => `${n}`, max }: { rows: { name: string; value: number; note?: string }[]; format?: (n: number) => string; max?: number }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="py-6 text-center text-sm text-muted">No data in this period.</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.name} title={r.note}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="truncate text-fg">{r.name}</span>
            <span className="shrink-0 font-medium tabular-nums text-fg">{format(r.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-brand transition-[width] duration-700" style={{ width: `${Math.max(2, (r.value / top) * 100)}%` }} />
          </div>
          {r.note && <p className="mt-0.5 text-xs text-muted">{r.note}</p>}
        </li>
      ))}
    </ul>
  );
}
