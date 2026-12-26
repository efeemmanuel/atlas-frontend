/** Overview, money, sales, stock and losses: each made of the same parts, showing only the figures this person may see. */
'use client';
import { CircleCheckBig, Info, OctagonAlert, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { ChartPanel, OnTimeBars, RankBars } from '@/components/charts';
import { withQuery } from '@/components/command/data';
import { useGet } from '@/components/platform/types';
import { Button, EmptyState, ListSelect, Notice, Panel, StatCard, StatStrip } from '@/components/ui';
import { money, num } from '@/lib/format';
import { useSession } from '@/lib/session';
import { OverTime, pointName } from './charts';
import { OwnFigures } from './own-figures';
import { SideBySide } from './side-by-side';
import { Figures, Insight, lossOf, Measure, MEASURES, NAMES, Overview, pct, Rank, salesOf, TabProps, useFigure } from './types';

const has = (d: Overview, ...m: Measure[]) => m.filter((k) => d.now[k] !== undefined);
const used = (d: Overview, m: Measure) => d.now[m] !== undefined && (!!d.now[m] || !!d.before[m]);
const Two = ({ children }: { children: React.ReactNode }) => <div className="grid gap-4 xl:grid-cols-2">{children}</div>;

function Cards({ d, of }: { d: Overview; of: Measure[] }) {
  const { card } = useFigure();
  const shown = has(d, ...of).slice(0, 4);
  return shown.length ? <StatStrip>{shown.map((m) => <StatCard key={m} {...card(d, m)} />)}</StatStrip> : null;
}

const TONE = { good: [CircleCheckBig, 'text-ok'], warn: [TriangleAlert, 'text-warn'], bad: [OctagonAlert, 'text-bad'], info: [Info, 'text-info'] } as const;
const SAID = { good: 'Good news', warn: 'Look at this', bad: 'Needs attention', info: 'Good to know' };
export function StandsOut({ list, open }: { list: Insight[]; open: TabProps['open'] }) {
  return (
    <Panel title={<span>What stands out<span className="block text-xs font-normal text-muted">Found by fixed rules in your own records, each with its reason</span></span>}>
      {list.length ? (
        <ul className="grid gap-x-8 lg:grid-cols-2">
          {list.map((i) => {
            const [Icon, look] = TONE[i.tone];
            return (
              <li key={i.key} className="flex gap-3 border-b border-line py-3.5 last:border-0">
                <Icon role="img" aria-label={SAID[i.tone]} className={`mt-0.5 h-5 w-5 shrink-0 ${look}`} />
                <div className="min-w-0 flex-1"><p className="text-sm font-medium text-fg">{i.text}</p><p className="mt-0.5 text-xs leading-relaxed text-muted">{i.why}</p></div>
                <Button size="sm" variant="ghost" onClick={() => open(i.tab)}>Look<span className="sr-only"> at: {i.text}</span></Button>
              </li>
            );
          })}
        </ul>
      ) : <EmptyState title="Nothing unusual">No big changes, no unusual losses. If you just started, Atlas needs some weeks to compare with.</EmptyState>}
    </Panel>
  );
}

function OnTime({ d }: { d: Overview }) {
  if (d.now.delivered === undefined) return null;
  const rows = d.rows.map((r) => ({ date: r.date, onTime: (r.delivered ?? 0) - (r.late ?? 0), late: r.late ?? 0 }));
  return (
    <ChartPanel title="Deliveries" subtitle="on time and late" table={{ headers: ['From', 'On time', 'Late'], rows: rows.map((r) => [pointName(r.date, d.by), r.onTime, r.late]) }}>
      {rows.some((r) => r.onTime || r.late) ? <OnTimeBars data={rows} height={230} name={(x) => pointName(x, d.by)} /> : <EmptyState title="Nothing in this period">No finished deliveries.</EmptyState>}
    </ChartPanel>
  );
}

export function OverviewTab({ d, open, filters }: TabProps) {
  const sales = salesOf(d);
  const [own, setOwn] = useState<Measure>();
  const choices = NAMES.filter((m) => used(d, m));
  const chosen = own && choices.includes(own) ? own : choices.find((m) => m !== sales && (m === 'profit' || m === 'orderProfit')) ?? choices.find((m) => m !== sales && m !== 'late');
  const cards = ([sales, 'profit', 'orderProfit', 'delivered', lossOf(d), 'deliveryCosts', 'ticketMoney', 'passengers', 'emptySeats', 'hirePaid', 'orders'] as (Measure | null)[]).filter((m, i, all): m is Measure => !!m && all.indexOf(m) === i);
  return (
    <div className="space-y-4">
      <Cards d={d} of={cards} />
      <StandsOut list={d.insights} open={open} />
      <Two>{sales && <OverTime d={d} of={sales} title={sales === 'invoiced' ? 'Sales, by what was charged' : undefined} />}<OnTime d={d} /></Two>
      {chosen && (
        <section aria-label="Any figure" className="space-y-3">
          <div className="max-w-xs"><ListSelect label="Any figure over time" options={choices.map((m) => ({ id: m, label: MEASURES[m][0] }))} value={chosen} onChange={(m) => setOwn(m as Measure)} /></div>
          <OverTime d={d} of={chosen} height={260} />
        </section>
      )}
      <OwnFigures d={d} filters={filters} />
    </div>
  );
}

/** From what was charged down to what is left, a line at a time. */
function Leftover({ now, before }: { now: Figures; before: Figures | null }) {
  const cur = useSession().branding.currency;
  const lines = (f: Figures) => {
    const lost = (f.missingValue ?? 0) + (f.damagedValue ?? 0) - (f.foundValue ?? 0);
    const costs: [string, number | undefined][] = [['Cost of the goods sold', f.goodsCost], ['Delivery costs', f.deliveryCosts], ['Vehicle service', f.service], ['Missing and damaged goods', f.missingValue === undefined ? undefined : lost]];
    const seen = costs.filter((c): c is [string, number] => c[1] !== undefined);
    const start = (f.invoiced ?? 0) - (f.unknownCost ?? 0);
    return { start, seen, left: seen.reduce((t, [, v]) => t - v, start) };
  };
  const a = lines(now), b = before && lines(before);
  const top = Math.max(1, a.start, ...a.seen.map(([, v]) => Math.abs(v)));
  const line = (name: string, v: number, was: number | undefined, look: string, strong = false) => (
    <li key={name} className={strong ? 'border-t border-line pt-3' : ''}>
      <div className="flex justify-between gap-3 text-sm"><span className={strong ? 'font-semibold text-fg' : 'text-fg'}>{name}</span><span className={`tabular-nums ${strong ? `font-semibold ${v < 0 ? 'text-bad' : 'text-ok'}` : 'text-fg'}`}>{money(v, cur)}</span></div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2"><div className={`h-full rounded-full ${look}`} style={{ width: `${v ? Math.max(1, (Math.abs(v) / top) * 100) : 0}%` }} /></div>
      {was !== undefined && <p className="mt-1 text-xs text-muted">Before: {money(was, cur)}</p>}
    </li>
  );
  return (
    <Panel title={<span>Where the money goes<span className="block text-xs font-normal text-muted">Of every {money(100, cur)} charged, {money(a.start > 0 ? Math.round((a.left / a.start) * 100) : 0, cur)} is left, before wages, rent and tax</span></span>}>
      <ul className="space-y-3.5">
        {line('Charged to customers', a.start, b?.start, 'bg-brand')}
        {a.seen.map(([name, v], i) => line(`− ${name}`, v, b?.seen[i]?.[1], 'bg-muted'))}
        {line('What is left', a.left, b?.left, a.left < 0 ? 'bg-bad' : 'bg-ok', true)}
      </ul>
      {!!now.unknownCost && <div className="mt-4"><Notice tone="warn">{money(now.unknownCost, cur)} was charged for goods without a cost price. It is left out here, because nobody knows what it earned.</Notice></div>}
      {!!now.unvalued && <div className="mt-4"><Notice tone="warn">{num(now.unvalued)} missing or damaged units have no cost price, so the real loss is higher.</Notice></div>}
    </Panel>
  );
}

/** Money that comes in without an invoice: orders, deliveries, vehicles given out, and cash on delivery. */
const COMES_IN: Measure[] = ['orderProfit', 'deliveryProfit', 'ticketMoney', 'hirePaid', 'cashCollected'], MORE: Measure[] = ['passengers', 'emptySeats', 'deliveryIncome', 'hireCharged', 'cashForClients', 'cashShort'];
const BESIDE = [...COMES_IN, ...MORE];
export const hasMoney = (d: Overview) => d.now.invoiced !== undefined || has(d, ...BESIDE).length > 0;
function Beside({ d }: { d: Overview }) {
  const { card } = useFigure();
  const shown = BESIDE.filter((m) => used(d, m));
  if (!shown.length) return d.now.invoiced === undefined ? <Panel><EmptyState title="Nothing in this period">Money shows here once there are orders, paid deliveries, tickets or vehicles given out.</EmptyState></Panel> : null;
  const cards = (of: Measure[]) => shown.some((m) => of.includes(m)) && <StatStrip>{shown.filter((m) => of.includes(m)).map((m) => <StatCard key={m} {...card(d, m)} />)}</StatStrip>;
  return <>{cards(COMES_IN)}{cards(MORE)}<Two>{shown.filter((m) => COMES_IN.includes(m)).map((m) => <OverTime key={m} d={d} of={m} />)}</Two></>;
}

export function MoneyTab({ d, filters }: TabProps) {
  const { card } = useFigure();
  const cur = useSession().branding.currency;
  if (d.now.invoiced === undefined) return <div className="space-y-4"><Beside d={d} /></div>;
  const any = used(d, 'invoiced') || used(d, 'paid');
  const known = d.now.invoiced - (d.now.unknownCost ?? 0);
  const owed = d.now.invoiced - (d.now.paid ?? 0);
  return (
    <div className="space-y-4">
      {!any && <Notice tone="info">Money is counted from the invoices you make in Atlas, and there are none in this period. Orders are under Sales.</Notice>}
      <StatStrip>
        <StatCard {...card(d, 'invoiced')} />
        <StatCard {...card(d, 'paid')} />
        {d.now.profit !== undefined && <StatCard {...card(d, 'profit')} hint={known > 0 ? `${pct(d.now.profit / known)} of what was charged` : undefined} />}
        <StatCard label="Charged, not yet paid" about="What was invoiced in this period, less what was paid in it. A payment for an older invoice counts too." value={money(Math.max(0, owed), cur)} hint="of this period alone" tone={owed > d.now.invoiced * 0.3 ? 'warn' : undefined} />
      </StatStrip>
      <Two>
        {d.now.goodsCost !== undefined && any ? <Leftover now={d.now} before={d.comparable ? d.before : null} /> : <OverTime d={d} of="invoiced" title="Charged to customers" />}
        <div className="space-y-4">{d.now.profit !== undefined && <OverTime d={d} of="profit" />}<OverTime d={d} of="paid" title="Payments received" /></div>
      </Two>
      <SideBySide comparable={d.comparable} lists={d.lists.filter((l) => l === 'products' || l === 'customers' || l === 'branches')} first={d.now.profit !== undefined && any ? 'profit' : undefined} show={['invoiced', 'profit', 'paid', 'discounts', 'deliveryCosts', 'missingValue']} filters={filters} />
      <Beside d={d} />
    </div>
  );
}

export function SalesTab({ d, filters }: TabProps) {
  const { card } = useFigure();
  const cur = useSession().branding.currency;
  const each = d.now.orderValue !== undefined && d.now.orders ? d.now.orderValue / d.now.orders : null;
  return (
    <div className="space-y-4">
      <StatStrip>
        {has(d, 'orders', 'orderValue', 'units').map((m) => <StatCard key={m} {...card(d, m)} />)}
        {each !== null ? <StatCard label="A usual order" about="The value of all orders in this period, divided by how many there were." value={money(each, cur)} hint={d.before.orders ? `was ${money((d.before.orderValue ?? 0) / d.before.orders, cur)}` : undefined} /> : <StatCard {...card(d, 'cancelled')} />}
      </StatStrip>
      <Two>{has(d, 'orders', 'orderValue').map((m) => <OverTime key={m} d={d} of={m} />)}</Two>
      <SideBySide comparable={d.comparable} lists={d.lists.filter((l) => l === 'products' || l === 'customers' || l === 'branches')} first={d.now.orderValue !== undefined ? 'orderValue' : undefined} show={['orderValue', 'orderProfit', 'units', 'orders', 'discounts', 'delivered']} filters={filters} />
      {(used(d, 'discounts') || used(d, 'cancelled')) && <Two>{has(d, 'discounts', 'cancelled').map((m) => <OverTime key={m} d={d} of={m} title={m === 'discounts' ? 'Given away by selling below the price' : undefined} />)}</Two>}
    </div>
  );
}

export function StockTab({ d, filters }: TabProps) {
  const { say } = useFigure();
  const lost = lossOf(d);
  const reasons = useGet<Rank>(withQuery('/analytics/rank', { ...filters, of: 'reasons', limit: '8', sort: lost }));
  const by = reasons.data?.by;
  return (
    <div className="space-y-4">
      <Cards d={d} of={lost === 'missingValue' ? ['missingValue', 'damagedValue', 'foundValue', 'extraMaterials'] : ['missing', 'damaged', 'found', 'made']} />
      {!!d.now.unvalued && <Notice tone="warn">{num(d.now.unvalued)} of the lost units have no cost price, so losses are shown in units. Give those products a cost price, by receiving them with their price, to see what it cost you.</Notice>}
      <Two>
        <OverTime d={d} of={lost} title="Goods that went missing" />
        <ChartPanel title="Why goods were lost" subtitle="missing and damaged, as it was written down" table={{ headers: ['Reason', by ? MEASURES[by][0] : ''], rows: (reasons.data?.data ?? []).map((r) => [r.name, by ? say(by, r[by] ?? 0) : '']) }}>
          {reasons.error ? <Notice>{reasons.error}</Notice> : <RankBars format={(n) => (by ? say(by, n) : num(n))} rows={(reasons.data?.data ?? []).map((r) => ({ name: r.name, value: (by && r[by]) || 0, note: `${num(r.missing ?? 0)} missing, ${num(r.damaged ?? 0)} damaged` }))} />}
        </ChartPanel>
      </Two>
      <SideBySide comparable={d.comparable} lists={d.lists.filter((l) => l === 'warehouses' || l === 'products' || l === 'reasons')} first={lost} show={['missingValue', 'missing', 'damagedValue', 'damaged', 'found', 'made', 'bought']} filters={filters} />
      {(used(d, 'made') || used(d, 'bought')) && <Two>{has(d, 'made', 'bought').map((m) => <OverTime key={m} d={d} of={m} />)}</Two>}
    </div>
  );
}
