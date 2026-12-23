/**
 * Analytics: figures over time and per branch, driver and provider, with downloads.
 * Uses GET /analytics/trends (per day or week) and GET /dashboard (breakdowns),
 * and GET /reports/:name?format=csv|xlsx for downloads.
 */
'use client';
import { Download, FileSpreadsheet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ChartPanel, OnTimeBars, RankBars, TrendArea } from '@/components/charts';
import { Period, PeriodPicker, periodFor } from '@/components/period';
import { Menu, MenuItem, Notice, PageHeader, Panel, Segmented, Skeleton, StatCard, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { change, money, num, previous } from '@/lib/format';
import { useSession } from '@/lib/session';

type Breakdown = 'perBranch' | 'perDriver' | 'perProvider';

export default function AnalyticsPage() {
  const s = useSession();
  const cur = s.branding.currency;
  const [period, setPeriod] = useState<Period>(() => periodFor('30'));
  const [interval, setInterval] = useState<'day' | 'week'>('day');
  const [by, setBy] = useState<Breakdown>('perBranch');
  const [t, setT] = useState<any>(null);
  const [d, setD] = useState<any>(null);
  const [pt, setPt] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const q = (from: string, to: string, extra = {}) => new URLSearchParams({ ...(s.branchId && { branchId: s.branchId }), from, to, ...extra }).toString();
    const p = previous(period.from, period.to);
    Promise.all([api(`/analytics/trends?${q(period.from, period.to, { interval })}`), api(`/dashboard?${q(period.from, period.to)}`), api(`/analytics/trends?${q(p.from, p.to, { interval })}`)])
      .then(([trend, dash, before]) => {
        setT(trend);
        setD(dash);
        setPt(before);
        setError('');
      })
      .catch((e) => setError(e.message));
  }, [s.branchId, period, interval]);

  const sum = (rows: any[] | undefined, k: string) => (rows ?? []).reduce((n, r) => n + r[k], 0);
  const totals = t && {
    orders: sum(t.rows, 'orders'),
    value: sum(t.rows, 'orderValue'),
    delivered: sum(t.rows, 'delivered'),
    onTime: sum(t.rows, 'onTime'),
    costs: sum(t.rows, 'costs'),
  };
  const before = pt && { orders: sum(pt.rows, 'orders'), value: sum(pt.rows, 'orderValue'), delivered: sum(pt.rows, 'delivered'), onTime: sum(pt.rows, 'onTime'), costs: sum(pt.rows, 'costs') };
  const rate = (x: any) => (x && x.delivered ? Math.round((x.onTime / x.delivered) * 100) : null);

  const download = (name: string, format: 'csv' | 'xlsx') => {
    const q = new URLSearchParams({ ...(s.branchId && { branchId: s.branchId }), from: period.from, to: period.to, format });
    window.location.assign(`/api/reports/${name}?${q}`);
  };

  return (
    <div>
      <PageHeader
        title="Analytics"
        subtitle={`${period.from} to ${period.to}`}
        actions={
          <>
            <PeriodPicker value={period} onChange={setPeriod} />
            <Segmented label="Group by" value={interval} onChange={setInterval} items={[{ value: 'day', label: 'Daily' }, { value: 'week', label: 'Weekly' }]} />
            <Menu trigger={() => <button className="inline-flex h-10 items-center gap-2 rounded-ctl border border-line bg-surface px-4 text-sm font-medium text-fg hover:bg-surface-2"><Download className="h-4 w-4" /> Download</button>}>
              {[['on-time', 'On-time report'], ['deliveries', 'Deliveries'], ['stock', 'Stock']].flatMap(([k, label]) => [
                <MenuItem key={`${k}x`} icon={<FileSpreadsheet />} onClick={() => download(k, 'xlsx')}>{label} (Excel)</MenuItem>,
                <MenuItem key={`${k}c`} icon={<Download />} onClick={() => download(k, 'csv')}>{label} (CSV)</MenuItem>,
              ])}
            </Menu>
          </>
        }
      />

      {error && <Notice>{error}</Notice>}
      {!t && !error && <div className="grid gap-4 md:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="panel p-5"><Skeleton className="h-52 w-full" /></div>)}</div>}

      {t && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Orders" value={num(totals.orders)} change={change(totals.orders, before?.orders)} hint="vs previous period" />
            <StatCard label="Order value" value={money(totals.value, cur)} change={change(totals.value, before?.value)} hint="vs previous period" />
            <StatCard label="On-time delivery" value={rate(totals) == null ? '—' : `${rate(totals)}%`} change={change(rate(totals), rate(before))} hint={`${num(totals.delivered)} delivered`} />
            <StatCard label="Delivery costs" value={money(totals.costs, cur)} change={change(totals.costs, before?.costs)} goodWhen="down" hint="vs previous period" />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <ChartPanel title="Orders" subtitle={`per ${t.interval}`} table={{ headers: ['Date', 'Orders'], rows: t.rows.map((r: any) => [r.date, r.orders]) }}>
              <TrendArea data={t.rows} dataKey="orders" name="Orders" />
            </ChartPanel>
            <ChartPanel title="Order value" subtitle={`per ${t.interval}`} table={{ headers: ['Date', 'Value'], rows: t.rows.map((r: any) => [r.date, money(r.orderValue, cur)]) }}>
              <TrendArea data={t.rows} dataKey="orderValue" name="Order value" format={(n) => money(n, cur)} />
            </ChartPanel>
            <ChartPanel title="Deliveries" subtitle={`per ${t.interval}, on time and late`} table={{ headers: ['Date', 'On time', 'Late'], rows: t.rows.map((r: any) => [r.date, r.onTime, r.late]) }}>
              <OnTimeBars data={t.rows} />
            </ChartPanel>
            <ChartPanel title="Delivery costs" subtitle={`per ${t.interval}`} table={{ headers: ['Date', 'Costs'], rows: t.rows.map((r: any) => [r.date, money(r.costs, cur)]) }}>
              <TrendArea data={t.rows} dataKey="costs" name="Costs" format={(n) => money(n, cur)} />
            </ChartPanel>
          </div>

          {d?.onTime && (
            <Panel title="On-time delivery by…">
              <div className="mb-5">
                <Tabs value={by} onChange={setBy} items={[{ value: 'perBranch', label: 'Branch', count: d.onTime.perBranch.length }, { value: 'perDriver', label: 'Driver', count: d.onTime.perDriver.length }, { value: 'perProvider', label: 'Delivery partner', count: d.onTime.perProvider.length }]} />
              </div>
              <RankBars max={100} format={(n) => `${n}%`} rows={d.onTime[by].map((r: any) => ({ name: r.name, value: r.rate ?? 0, note: `${r.delivered} delivered · ${r.onTime} on time · ${r.late} late` }))} />
            </Panel>
          )}

          {d?.orders && d.orders.perBranch.length > 0 && (
            <ChartPanel title="Orders by branch" subtitle="value in period" table={{ headers: ['Branch', 'Orders', 'Value'], rows: d.orders.perBranch.map((b: any) => [b.branch, b.orders, money(b.value, cur)]) }}>
              <RankBars format={(n) => money(n, cur)} rows={d.orders.perBranch.map((b: any) => ({ name: b.branch, value: b.value, note: `${b.orders} orders` }))} />
            </ChartPanel>
          )}
        </div>
      )}
    </div>
  );
}
