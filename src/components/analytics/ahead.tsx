/** What may come: a forecast of one figure, its seasons, and which stock runs out. */
'use client';
import { useState } from 'react';
import { ChartPanel, CountBars } from '@/components/charts';
import { withQuery } from '@/components/command/data';
import { useGet } from '@/components/platform/types';
import { activeProductsUrl, toProduct } from '@/components/stock/pickers';
import { DataTable, EmptyState, ListSelect, Notice, Option, Panel, SearchSelect, Segmented, Skeleton } from '@/components/ui';
import { day, num } from '@/lib/format';
import { useSession } from '@/lib/session';
import { AheadChart, pointName } from './charts';
import { Ahead, Measure, MEASURES, TabProps, useFigure } from './types';

const CHOICES: Measure[] = ['invoiced', 'orderValue', 'orders', 'units', 'paid', 'profit', 'orderProfit', 'made', 'delivered', 'deliveryCosts', 'deliveryIncome', 'deliveryProfit', 'ticketMoney', 'passengers', 'hirePaid', 'cashCollected', 'fuel', 'missingValue', 'missing'];
const BY_PRODUCT: Measure[] = ['invoiced', 'orderValue', 'units', 'profit', 'made', 'missingValue', 'missing'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function AheadTab({ d, filters }: TabProps) {
  const s = useSession();
  const { say } = useFigure();
  const choices = CHOICES.filter((m) => d.now[m] !== undefined);
  const [of, setOf] = useState<Measure>(d.now.invoiced ? 'invoiced' : d.now.orderValue !== undefined ? 'orderValue' : choices[0]);
  const [product, setProduct] = useState<Option | null>(null);
  const [weeks, setWeeks] = useState<'4' | '8' | '13' | '26'>('8');
  const mayProduct = BY_PRODUCT.includes(of) && s.can('products.view');
  const { data: a, error } = useGet<Ahead>(of ? withQuery('/analytics/ahead', { branchId: filters.branchId, of, weeks, productId: (mayProduct && product?.id) || '' }) : null);
  // Asked without a product: it stays when one is chosen.
  const { data: base } = useGet<Ahead>(withQuery('/analytics/ahead', { branchId: filters.branchId, of: of ?? 'orders', weeks: '8' }));
  if (!of) return <Panel><EmptyState title="No figures to show">Your role sees none of the figures a forecast is made of.</EmptyState></Panel>;
  const f = (n: number) => say(of, Math.round(n));
  const out = base?.runsOut;
  return (
    <div className="space-y-4">
      <Panel>
        <div className="grid items-end gap-4 md:grid-cols-[1fr_1fr_auto]">
          <ListSelect label="What" options={choices.map((m) => ({ id: m, label: MEASURES[m][0] }))} value={of} onChange={(m) => m && setOf(m as Measure)} />
          {mayProduct ? <SearchSelect label="Of which product" none="All products" placeholder="Search products" value={product} onChange={setProduct} url={activeProductsUrl} toOption={toProduct} /> : <span />}
          <Segmented label="How far ahead" value={weeks} onChange={setWeeks} items={[{ value: '4', label: '4 weeks' }, { value: '8', label: '8 weeks' }, { value: '13', label: 'A quarter' }, { value: '26', label: 'Half a year' }]} />
        </div>
      </Panel>
      {error && <Notice>{error}</Notice>}
      {!a && !error && <Panel><Skeleton className="h-72 w-full" /></Panel>}
      {a && <AheadChart a={a} of={of} />}
      {a?.seasons && (
        <div className="grid gap-4 xl:grid-cols-2">
          <ChartPanel title="By month" subtitle={a.seasons.wholeYear ? 'the last two years, whole months' : 'whole months so far'} table={{ headers: ['Month', MEASURES[of][0]], rows: a.seasons.months.map((m) => [pointName(m.date, 'month'), f(m.value)]) }}>
            {a.seasons.months.length > 1 ? <><CountBars data={a.seasons.months.map((m) => ({ ...m, at: pointName(m.date, 'month') }))} dataKey="value" name={MEASURES[of][0]} label="at" format={f} />{!a.seasons.wholeYear && <p className="mt-2 text-xs text-muted">Seasons show once the same month has come round twice.</p>}</> : <EmptyState title="Not enough data yet">Months are shown once two of them are complete.</EmptyState>}
          </ChartPanel>
          <ChartPanel title="A usual week" subtitle="average of the last twelve weeks" table={{ headers: ['Day', MEASURES[of][0]], rows: a.seasons.weekdays.map((w) => [DAYS[w.day - 1], f(w.value)]) }}>
            {a.seasons.weekdays.length ? <CountBars data={a.seasons.weekdays.map((w) => ({ ...w, at: DAYS[w.day - 1] }))} dataKey="value" name={MEASURES[of][0]} label="at" format={f} /> : <EmptyState title="Not enough data yet">A usual week shows after four weeks.</EmptyState>}
          </ChartPanel>
        </div>
      )}
      {out && (
        <Panel pad={false} title={<span>Stock that runs out<span className="block text-xs font-normal text-muted">Free stock at the speed it left in the last four weeks</span></span>}>
          <DataTable
            rows={out.slice(0, 30)} rowKey={(r) => r.id} rowHref={(r) => `/products/${r.id}`}
            columns={[
              { key: 'name', header: 'Product', cell: (r) => r.name },
              { key: 'free', header: 'Free now', align: 'right', cell: (r) => `${num(r.free)} ${r.unit}` },
              { key: 'week', header: 'Leaves each week', align: 'right', cell: (r) => num(Math.round(r.perWeek * 10) / 10) },
              { key: 'lasts', header: 'Runs out', align: 'right', cell: (r) => <span className={r.days <= 7 ? 'font-medium text-bad' : r.days <= 21 ? 'text-warn' : ''}>{r.runsOutOn ? day(r.runsOutOn) : 'in over a year'}</span> },
            ]}
            empty={<EmptyState title="Not enough data yet">Atlas needs a product to leave on three days in four weeks before it says how long it lasts.</EmptyState>}
          />
        </Panel>
      )}
    </div>
  );
}
