/** Everything platform admins did: figures, when and by whom, filters, exports, and the entries as a timeline or a table. */
'use client';
import { Building2, ChevronDown, Download, FileSpreadsheet, FileText, ListChecks, Printer, ShieldAlert, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { ChartPanel, CountBars, RankBars, WeekHours } from '@/components/charts';
import { ActivityFeed, Kind, KINDS } from '@/components/platform/activity-list';
import { usePlatform } from '@/components/platform/session';
import { useGet } from '@/components/platform/types';
import {
  ActiveFilters, Button, ChoiceChips, DATE_PRESETS, EmptyState, FilterButton, FilterDrawer, FilterSection, Input, ListSelect, Menu, MenuItem, MultiChips, Notice, PageHeader, Panel, presetLabel, presetRange, QuickFilters,
  SavedViews, SearchBox, SearchSelect, Segmented, Skeleton, SortMenu, StatCard, StatStrip, Toolbar, useToast, useUrlFilters,
} from '@/components/ui';
import { download } from '@/lib/api';
import { day, num } from '@/lib/format';

interface Count { id: string; name: string; count: number }
interface Summary {
  total: number; businesses: number; people: number; kinds: Record<Kind, number>; admins: Count[]; topBusinesses: Count[]; tenant: string | null;
  interval: 'day' | 'week' | 'month'; trend: { date: string; count: number }[]; hours: { day: number; hour: number; count: number }[];
}
/** The first moment of a day here, `add` days on. */
const start = (date: string, add = 0) => {
  if (!date) return '';
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d + add).toISOString();
};
const WHEN = DATE_PRESETS.map((d) => (d.value ? d : { value: 'all', label: d.label }));
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const query = (x: Record<string, string>) => new URLSearchParams(Object.entries(x).filter(([, v]) => v)).toString();
const kindItems = Object.entries(KINDS).map(([value, k]) => ({ value, label: k.label }));
const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function ActivityPage() {
  const { can } = usePlatform();
  const toast = useToast();
  const F = useUrlFilters({ q: '', kinds: '', adminId: '', tenantId: '', when: '30d', from: '', to: '', sort: 'newest', view: 'timeline' }, 'platform-activity');
  const v = F.values;
  const [panel, setPanel] = useState(false);
  const [picked, setPicked] = useState<{ id: string; label: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const dates = presetRange(v.when, v.from, v.to);
  const filters = { q: v.q, kinds: v.kinds, adminId: v.adminId, tenantId: v.tenantId, since: start(dates.from), until: start(dates.to, 1) };
  const got = useGet<Summary>(`/platform/activity/summary?${query({ ...filters, tz })}`);
  // The last figures stay while the next ones load.
  const [s, setS] = useState<Summary>();
  if (got.data && got.data !== s) setS(got.data);
  const period = v.when === 'all' ? 'Any time' : presetLabel(v.when, v.from, v.to);
  const everyKind = s && Object.values(s.kinds).reduce((a, b) => a + b, 0);
  const tags = [
    ...v.kinds.split(',').filter(Boolean).map((k) => ({ key: k, label: KINDS[k as Kind]?.label ?? k, onRemove: () => F.set({ kinds: v.kinds.split(',').filter((x) => x !== k).join(',') }) })),
    v.adminId && { key: 'admin', label: `Who: ${s?.admins.find((a) => a.id === v.adminId)?.name ?? 'chosen person'}`, onRemove: () => F.set({ adminId: '' }) },
    v.tenantId && { key: 'tenant', label: `Business: ${s?.tenant ?? 'chosen'}`, onRemove: () => F.set({ tenantId: '' }) },
    v.when !== '30d' && { key: 'when', label: `When: ${period}`, onRemove: () => F.set({ when: '30d', from: '', to: '' }) },
  ].filter((x) => !!x);
  const save = async (format: 'xlsx' | 'csv') => {
    setSaving(true);
    try {
      await download(`/platform/activity/export?${query({ ...filters, tz, format })}`);
      toast('Saved. This export is in the activity too.');
      got.reload();
    } catch (e) {
      toast((e as Error).message, 'bad');
    }
    setSaving(false);
  };
  const each = s?.interval === 'month' ? 'per month' : s?.interval === 'week' ? 'per week' : 'per day';
  const label = (d: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...(s?.interval === 'month' ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' }) }).format(new Date(`${d}T00:00:00Z`));
  const loading = <Skeleton className="h-52 w-full" />;
  return (
    <div>
      <PageHeader
        title="Activity"
        subtitle="Everything platform admins did, here and inside businesses"
        actions={can('activity.export') && (
          <Menu wide trigger={() => <Button variant="secondary" busy={saving} icon={<Download className="h-4 w-4" />}>Export <ChevronDown className="h-4 w-4" /></Button>}>
            <MenuItem icon={<FileSpreadsheet />} onClick={() => save('xlsx')}>Excel, {s ? num(s.total) : 'all'} lines</MenuItem>
            <MenuItem icon={<FileText />} onClick={() => save('csv')}>CSV, {s ? num(s.total) : 'all'} lines</MenuItem>
            <MenuItem icon={<Printer />} onClick={() => window.print()}>Print or PDF, this page</MenuItem>
          </Menu>
        )}
      />
      {got.error && <div className="mb-4"><Notice>{got.error}</Notice></div>}
      <StatStrip>
        <StatCard label="Things done" value={s ? num(s.total) : '—'} hint={period} icon={<ListChecks />} />
        <StatCard label="Platform admins" value={s ? num(s.people) : '—'} hint="Who did them" icon={<UsersRound />} />
        <StatCard label="Businesses" value={s ? num(s.businesses) : '—'} hint="Changed or gone into" icon={<Building2 />} />
        <StatCard label="Sign-in trouble" value={s ? num(s.kinds.trouble) : '—'} hint="Wrong tries and lock-outs" icon={<ShieldAlert />} tone={s?.kinds.trouble ? 'warn' : undefined} />
      </StatStrip>

      <div className={`mb-4 grid items-stretch gap-4 transition-opacity xl:grid-cols-5 [&>*]:min-w-0 ${got.loading ? 'opacity-60' : ''}`} aria-busy={got.loading}>
        <div className="xl:col-span-3 [&>*]:h-full">
          <ChartPanel title="Over time" subtitle={each} table={{ headers: ['From', 'Things done'], rows: (s?.trend ?? []).map((x) => [day(x.date), x.count]) }}>
            {s ? <CountBars data={s.trend.map((x) => ({ ...x, label: label(x.date) }))} dataKey="count" name="Things done" label="label" height={200} /> : loading}
          </ChartPanel>
        </div>
        <div className="xl:col-span-2 [&>*]:h-full">
          <ChartPanel title="Busiest hours" subtitle="in your time" table={{ headers: ['Day', 'Hour', 'Things done'], rows: (s?.hours ?? []).toSorted((a, b) => b.count - a.count).map((x) => [dayNames[x.day - 1], `${String(x.hour).padStart(2, '0')}:00`, x.count]) }}>
            {s ? <WeekHours data={s.hours} name="done" /> : loading}
          </ChartPanel>
        </div>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <Panel pad={false}>
            <Toolbar tiles={false} search={<div className="flex w-full 2xl:w-96"><SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search person, business, number, email or address" /></div>}>
              <Segmented label="Show as" value={v.view === 'table' ? 'table' : 'timeline'} onChange={(view) => F.set({ view })} items={[{ value: 'timeline', label: 'Timeline' }, { value: 'table', label: 'Table' }]} />
              <FilterButton count={tags.length} onClick={() => setPanel(true)} />
              <SortMenu value={v.sort} onChange={(sort) => F.set({ sort })} options={[{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }]} />
              <SavedViews list="platform-activity" values={v} onPick={(vals) => F.set({ ...F.defaults, ...vals })} />
            </Toolbar>
            <QuickFilters value={v.kinds.includes(',') ? 'several' : v.kinds} onChange={(kinds) => F.set({ kinds })} items={[{ value: '', label: 'Everything', count: everyKind }, ...kindItems.filter((k) => s?.kinds[k.value as Kind] || v.kinds === k.value).map((k) => ({ ...k, count: s?.kinds[k.value as Kind], tone: k.value === 'trouble' ? ('bad' as const) : undefined }))]} />
            <ActiveFilters items={tags} onClear={() => F.reset(['sort', 'view', 'q'])} />
            <div className="paper border-t border-line">
              <ActivityFeed
                table={v.view === 'table'}
                filters={{ ...filters, sort: v.sort }}
                empty={<EmptyState title={tags.length || v.q ? 'Nothing matches' : 'Nothing in the last 30 days'} action={<Button variant="secondary" onClick={() => F.set({ ...F.defaults, when: 'all' })}>Show everything</Button>}>Try another search, fewer filters or a longer time.</EmptyState>}
              />
            </div>
          </Panel>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1 [&>*]:min-w-0">
          <Panel title="Who does the most">{s ? <RankBars rows={s.admins.slice(0, 6).map((a) => ({ name: a.name, value: a.count }))} format={num} /> : loading}</Panel>
          <Panel title="By type">{s ? <RankBars rows={kindItems.map((k) => ({ name: k.label, value: s.kinds[k.value as Kind] })).filter((k) => k.value).toSorted((a, b) => b.value - a.value)} format={num} /> : loading}</Panel>
          <Panel title="Businesses with the most">{s ? <RankBars rows={s.topBusinesses.map((b) => ({ name: b.name, value: b.count }))} format={num} /> : loading}</Panel>
        </div>
      </div>

      <FilterDrawer open={panel} onClose={() => setPanel(false)} eyebrow="Activity" values={v} defaults={F.defaults} onApply={(d) => F.set(d)}>
        {(d, set) => (
          <>
            <FilterSection title="When">
              <ChoiceChips label="When" value={d.when} onChange={(w) => set({ when: w })} items={WHEN} />
              {d.when === 'custom' && <><Input type="date" label="From" value={d.from} max={d.to || undefined} onChange={(e) => set({ from: e.target.value })} /><Input type="date" label="To" value={d.to} min={d.from || undefined} onChange={(e) => set({ to: e.target.value })} /></>}
            </FilterSection>
            <FilterSection title="Type" hint="Pick one or more."><MultiChips label="Type" value={d.kinds} onChange={(kinds) => set({ kinds })} items={kindItems} /></FilterSection>
            <FilterSection title="Who and where">
              <ListSelect label="Platform admin" none="Everyone" options={(s?.admins ?? []).map((a) => ({ id: a.id, label: a.name, note: num(a.count) }))} value={d.adminId} onChange={(adminId) => set({ adminId })} />
              {can('businesses.view') && <SearchSelect label="Business" none="Every business" placeholder="Search name or email" url={(q) => `/platform/tenants?sort=name&q=${q}`} toOption={(t) => ({ id: t.id, label: t.name })} value={d.tenantId ? { id: d.tenantId, label: picked?.id === d.tenantId ? picked.label : (s?.tenant ?? '…') } : null} onChange={(o) => { setPicked(o); set({ tenantId: o?.id ?? '' }); }} />}
            </FilterSection>
          </>
        )}
      </FilterDrawer>
    </div>
  );
}
