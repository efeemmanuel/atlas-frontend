/** Where and when goods went missing: at which stage, in which warehouse, in which month. Left out when nothing did. */
'use client';
import { ChartPanel, CountBars, RankBars } from '@/components/charts';
import { num } from '@/lib/format';
import { Summary, STAGE_WORDS } from './types';

const monthName = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
const times = (n: number) => (n === 1 ? 'once' : `${n} times`);

export function Losses({ data, unit = 'units' }: { data: Summary; unit?: string }) {
  const stages = data.stages.filter((x) => x.kind === 'missing' && x.quantity > 0);
  const places = data.places.filter((x) => x.missing > 0);
  if (!stages.length) return null;
  const months = data.months.map((m) => ({ ...m, name: monthName(m.month) }));
  return (
    <div className="mb-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
      <ChartPanel title="How they went missing" subtitle={`Missing ${unit} by where it was noticed`} table={{ headers: ['Where', 'Missing', 'Times'], rows: stages.map((x) => [STAGE_WORDS[x.stage], num(x.quantity), x.times]) }}>
        <RankBars rows={stages.map((x) => ({ name: STAGE_WORDS[x.stage], value: x.quantity, note: times(x.times) }))} format={num} />
      </ChartPanel>
      <ChartPanel title="Which warehouse" subtitle="Lost on the way counts for the one it was going to" table={{ headers: ['Warehouse', 'Missing', 'Damaged'], rows: places.map((x) => [x.name, num(x.missing), num(x.damaged)]) }}>
        <RankBars rows={places.slice(0, 6).map((x) => ({ name: x.name, value: x.missing }))} format={num} />
      </ChartPanel>
      <div className="lg:col-span-2 xl:col-span-1">
        <ChartPanel title="Month by month" subtitle={`Missing ${unit}, up to twelve months`} table={{ headers: ['Month', 'Missing', 'Damaged'], rows: months.map((m) => [m.name, num(m.missing), num(m.damaged)]) }}>
          <CountBars data={months} dataKey="missing" name="Missing" label="name" height={200} format={num} />
        </ChartPanel>
      </div>
    </div>
  );
}
