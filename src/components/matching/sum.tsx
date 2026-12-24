/** The sum itself: what came in, and where all of it is now. Every part can be opened to see the records behind it. */
'use client';
import { AlertTriangle, CheckCircle2, CircleHelp, Factory, PackageX, SearchX, Send, Truck, Warehouse } from 'lucide-react';
import { ReactNode } from 'react';
import { Input, Notice, Panel, presetRange, Segmented, Skeleton } from '@/components/ui';
import { num } from '@/lib/format';
import { Part, Sum } from './types';

const WENT: { part: Part; label: string; icon: ReactNode; bar: string; text: string }[] = [
  { part: 'warehouses', label: 'In warehouses', icon: <Warehouse />, bar: 'bg-brand', text: 'text-brand' },
  { part: 'road', label: 'On the road', icon: <Truck />, bar: 'bg-info', text: 'text-info' },
  { part: 'delivered', label: 'Delivered', icon: <CheckCircle2 />, bar: 'bg-ok', text: 'text-ok' },
  { part: 'used', label: 'Used in production', icon: <Factory />, bar: 'bg-brand/50', text: 'text-brand' },
  { part: 'sent', label: 'To other warehouses', icon: <Send />, bar: 'bg-muted/60', text: 'text-muted' },
  { part: 'damaged', label: 'Damaged', icon: <PackageX />, bar: 'bg-warn', text: 'text-warn' },
  { part: 'missing', label: 'Missing', icon: <SearchX />, bar: 'bg-bad', text: 'text-bad' },
];
export const PART_WORDS: Record<Part, string> = { in: 'Came in', found: 'Found', arrived: 'From other warehouses', ...(Object.fromEntries(WENT.map((w) => [w.part, w.label])) as Record<'warehouses' | 'road' | 'delivered' | 'used' | 'damaged' | 'missing' | 'sent', string>) };

const share = (n: number, of: number) => (of > 0 ? (n / of) * 100 : 0);
/** 99.96% missing-free must not read as 100%. */
const percent = (p: number) => (p > 0 && p < 0.1 ? 'under 0.1%' : p > 99.9 && p < 100 ? '99.9%' : `${num(Math.round(p * 10) / 10)}%`);

export function SumPanel({ sum, unit = 'units', title = 'Where everything is', picked, onPick, action }: { sum?: Sum; unit?: string; title?: string; picked?: Part; onPick?: (p: Part) => void; action?: ReactNode }) {
  const cameIn = sum && ([['Already there at the start', sum.start], ['First stock', sum.opening], ['Made', sum.made], ['Bought', sum.bought], ['Found', sum.found], ['From other warehouses', sum.arrived]] as const).filter(([, n]) => n);
  const went = sum && WENT.filter((w) => sum[w.part as keyof Sum] || !['sent', 'road', 'used'].includes(w.part));
  const Tile = onPick ? 'button' : 'div';
  return (
    <Panel title={title} action={action} className="mb-4">
      {!sum && <div className="space-y-4"><Skeleton className="h-8 w-56" /><Skeleton className="h-4 w-full" /><Skeleton className="h-20 w-full" /></div>}
      {sum && went && cameIn && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <div>
              <p className="text-3xl font-semibold tracking-tight tabular-nums text-fg">{num(sum.total)} <span className="text-base font-medium text-muted">{unit} to account for</span></p>
              <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">{cameIn.map(([label, n]) => <span key={label}>{label} <b className="font-semibold tabular-nums text-fg">{num(n)}</b></span>)}</p>
            </div>
            <Verdict sum={sum} unit={unit} />
          </div>
          <div aria-hidden className="flex h-4 gap-0.5 overflow-hidden rounded-full bg-muted/15">
            {went.map((w) => { const n = sum[w.part as keyof Sum]; return n > 0 && <span key={w.part} className={`h-full min-w-1 ${w.bar} ${picked && picked !== w.part ? 'opacity-40' : ''} transition-opacity`} style={{ width: `${share(n, sum.total)}%` }} />; })}
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fit,minmax(6.75rem,1fr))]">
            {went.map((w) => {
              const n = sum[w.part as keyof Sum];
              return (
                <Tile key={w.part} {...(onPick && { type: 'button' as const, onClick: () => onPick(w.part), 'aria-pressed': picked === w.part })} className={`rounded-ctl border p-3 text-left last:odd:col-span-2 sm:last:odd:col-span-1 outline-none transition ${picked === w.part ? 'border-brand bg-brand-soft' : 'border-line bg-surface-2/50'} ${onPick ? 'hover:border-brand focus-visible:ring-2 focus-visible:ring-brand' : ''}`}>
                  <span className={`flex items-center gap-1.5 text-xs font-medium text-muted [&>svg]:h-4 [&>svg]:w-4`}><span className={`${w.text} [&>svg]:h-4 [&>svg]:w-4`}>{w.icon}</span>{w.label}</span>
                  <span className={`mt-1.5 block text-xl font-semibold tabular-nums ${n && (w.part === 'missing' || w.part === 'damaged') ? w.text : 'text-fg'}`}>{num(n)}</span>
                  <span className="text-xs text-muted">{percent(share(n, sum.total))}</span>
                </Tile>
              );
            })}
          </div>
          {sum.unexplained !== 0 && <Notice title={`${num(Math.abs(sum.unexplained))} ${unit} are not explained by any record`}>The stock figure and the records behind it no longer agree. That only happens when something was changed outside Atlas. Tell whoever looks after your system.</Notice>}
        </div>
      )}
    </Panel>
  );
}

/** The answer in one line. */
function Verdict({ sum, unit }: { sum: Sum; unit: string }) {
  const [tone, icon, words] = sum.unexplained !== 0 ? ['bg-bad/12 text-bad', <CircleHelp key="i" />, 'The records do not agree']
    : sum.missing > 0 ? ['bg-bad/12 text-bad', <AlertTriangle key="i" />, `${num(sum.missing)} ${sum.missing === 1 && unit === 'units' ? 'unit' : unit} missing, ${percent(sum.rate)}`]
      : ['bg-ok/12 text-ok', <CheckCircle2 key="i" />, sum.total ? 'Everything is accounted for' : 'Nothing has moved yet'];
  return <p className={`flex items-center gap-2 rounded-ctl px-3.5 py-2.5 text-sm font-semibold [&>svg]:h-5 [&>svg]:w-5 ${tone}`}>{icon}{words}</p>;
}

/** Since the start, or a part of time. The days are kept in the address with the other filters. */
export function When({ value, onChange }: { value: { period: string; from: string; to: string }; onChange: (v: { period: string; from: string; to: string }) => void }) {
  return (
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <Segmented label="Period" value={value.period} onChange={(period) => onChange({ ...value, period })} items={[{ value: '', label: 'Since the start' }, { value: '30d', label: '30 days' }, { value: 'month', label: 'This month' }, { value: 'custom', label: 'Custom' }]} />
      {value.period === 'custom' && (
        <>
          <div className="w-40"><Input label="From" type="date" value={value.from} max={value.to || undefined} onChange={(e) => onChange({ ...value, from: e.target.value })} /></div>
          <div className="w-40"><Input label="To" type="date" value={value.to} min={value.from || undefined} onChange={(e) => onChange({ ...value, to: e.target.value })} /></div>
        </>
      )}
    </div>
  );
}
export const daysOf = (v: { period: string; from: string; to: string }) => presetRange(v.period, v.from, v.to);
export const queryOf = (filters: Record<string, string>) => new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
