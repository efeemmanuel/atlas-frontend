/** Analytics: everything the business did, compared, side by side and ahead. Which tabs and figures show depends on the person's rights. */
'use client';
import { AheadTab } from '@/components/analytics/ahead';
import { AlertsTab } from '@/components/analytics/own-alerts';
import { ProcessesTab } from '@/components/analytics/processes';
import { MoneyTab, OverviewTab, SalesTab, StockTab } from '@/components/analytics/tabs';
import { FleetTab, RoadsTab } from '@/components/analytics/trips';
import { Overview, TabKey } from '@/components/analytics/types';
import { withQuery } from '@/components/command/data';
import { ExportButton } from '@/components/exports/export-button';
import { PeriodPicker, periodFor, Preset } from '@/components/period';
import { useGet } from '@/components/platform/types';
import { EmptyState, ListSelect, Notice, PageHeader, Panel, Segmented, Skeleton, Tabs, useUrlFilters } from '@/components/ui';
import { day, when } from '@/lib/format';
import { useSession } from '@/lib/session';

const TABS: { value: TabKey; label: string; show: (d: Overview, s: ReturnType<typeof useSession>) => boolean; body: typeof OverviewTab }[] = [
  { value: 'overview', label: 'Overview', show: () => true, body: OverviewTab },
  { value: 'money', label: 'Money', show: (d) => d.now.invoiced !== undefined, body: MoneyTab },
  { value: 'sales', label: 'Sales', show: (d) => d.parts.includes('sales'), body: SalesTab },
  { value: 'stock', label: 'Stock and losses', show: (d) => d.parts.includes('stock'), body: StockTab },
  { value: 'processes', label: 'Processes', show: (_, s) => s.moduleOn('plans') && s.can('processes.view'), body: ProcessesTab },
  { value: 'fleet', label: 'Drivers and vehicles', show: (d) => d.parts.includes('deliveries') || d.parts.includes('costs'), body: FleetTab },
  { value: 'roads', label: 'Roads', show: (d) => d.parts.includes('deliveries'), body: RoadsTab },
  { value: 'ahead', label: 'What is ahead', show: (d) => d.parts.length > 0, body: AheadTab },
  { value: 'alerts', label: 'My alerts', show: (_, s) => s.can('analytics.alerts'), body: AlertsTab },
];

export default function AnalyticsPage() {
  const s = useSession();
  const F = useUrlFilters({ tab: 'overview', preset: '30', from: '', to: '', by: '', against: 'before' });
  const v = F.values;
  const preset = v.preset as Preset;
  const period = preset === 'custom' && v.from && v.to ? { preset, from: v.from, to: v.to } : periodFor(preset === 'custom' ? '30' : preset, s.branding.timezone);
  const filters = { branchId: s.branchId, from: period.from, to: period.to, by: v.by, against: v.against };
  const { data: d, error } = useGet<Overview>(withQuery('/analytics', filters));
  const tabs = d ? TABS.filter((t) => t.show(d, s)) : [];
  const tab = tabs.find((t) => t.value === v.tab) ?? tabs[0];
  const Body = tab?.body;
  return (
    <div>
      <PageHeader title="Analytics" subtitle={`${day(period.from)} to ${day(period.to)}${d?.upTo ? `, up to date until ${when(d.upTo, s.branding.timezone)}` : ''}`} />
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3">
        <PeriodPicker long value={{ ...period, preset }} onChange={(p) => F.set({ preset: p.preset, from: p.preset === 'custom' ? p.from : '', to: p.preset === 'custom' ? p.to : '' })} />
        <Segmented label="Compare with" value={v.against as 'before' | 'year'} onChange={(against) => F.set({ against })} items={[{ value: 'before', label: 'Against the period before' }, { value: 'year', label: 'Last year' }]} />
        <div className="w-44"><ListSelect hideLabel label="Add up per" options={[{ id: 'auto', label: d && !v.by ? `Best fit (${d.by})` : 'Best fit' }, { id: 'day', label: 'Per day' }, { id: 'week', label: 'Per week' }, { id: 'month', label: 'Per month' }, { id: 'quarter', label: 'Per quarter' }]} value={v.by || 'auto'} onChange={(by) => F.set({ by: by === 'auto' ? '' : by })} /></div>
        <div className="ml-auto"><ExportButton list="analytics" filters={filters} /></div>
      </div>
      {error && <Notice>{error}</Notice>}
      {!d && !error && <div className="grid gap-4 md:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Panel key={i}><Skeleton className="h-52 w-full" /></Panel>)}</div>}
      {d && !d.parts.length && <Panel><EmptyState title="No figures to show">Your role opens this screen but none of its parts. Ask whoever looks after roles to tick orders, deliveries, costs or stock in analytics.</EmptyState></Panel>}
      {d && d.parts.length > 0 && Body && (
        <>
          <div className="mb-4"><Tabs value={tab.value} onChange={(t) => F.set({ tab: t })} items={tabs} /></div>
          {!d.comparable && d.since && <div className="mb-4"><Notice tone="info">Your records begin on {day(d.since)}, so there is no whole period to compare this one with yet.</Notice></div>}
          <Body key={tab.value} d={d} filters={filters} open={(t) => F.set({ tab: t })} />
        </>
      )}
    </div>
  );
}
