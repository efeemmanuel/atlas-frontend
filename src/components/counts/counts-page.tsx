/** Stock counts: what is being counted, what waits for approval, and how often the shelf and the system agree. */
'use client';
import { ClipboardList, Hourglass, Plus, Target } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ExportMenu } from '@/components/exports/export-button';
import { useGet } from '@/components/platform/types';
import { locationsUrl, toPlace } from '@/components/stock/pickers';
import { Model } from '@/components/three/lazy';
import { ActiveFilters, Badge, Button, DataTable, EmptyState, FilterButton, FilterDrawer, FilterSection, Input, Notice, Option, PageHeader, Pager, Panel, QuickFilters, SavedViews, SearchBox, SearchSelect, SortMenu, StatCard, StatStrip, Toolbar, useUrlFilters } from '@/components/ui';
import { ago, day, num, todayIn } from '@/lib/format';
import { useList, useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';
import { CountRow, CountSummary, STATUS_TONES, STATUS_WORDS } from './types';

export function CountsPage() {
  const s = useSession();
  const router = useRouter();
  const F = useUrlFilters({ q: '', show: '', locationId: '', from: '', to: '', sort: 'newest', limit: '20' }, 'stock-counts');
  const v = F.values;
  const [filtering, setFiltering] = useState(false);
  const { data: n } = useGet<CountSummary>(`/stock-counts/summary${s.branchId ? `?branchId=${s.branchId}` : ''}`);
  const filters = { q: v.q, show: v.show, locationId: v.locationId, from: v.from, to: v.to, branchId: s.branchId, sort: v.sort };
  const list = useList<CountRow>('/stock-counts', filters, Number(v.limit) || 20);
  const seesPlaces = s.can('locations.view');
  const place = useRecords<{ id: string; name: string; code: string }>('/locations', seesPlaces && v.locationId ? [v.locationId] : [])[v.locationId];
  const canStart = s.can('counts.start') && seesPlaces;
  const today = todayIn(s.branding.timezone);
  const chosen = [
    v.locationId && { key: 'place', label: place?.name ?? 'Warehouse', onRemove: () => F.set({ locationId: '' }) },
    v.from && { key: 'from', label: `From ${day(v.from)}`, onRemove: () => F.set({ from: '' }) },
    v.to && { key: 'to', label: `To ${day(v.to)}`, onRemove: () => F.set({ to: '' }) },
  ].filter((x) => !!x);
  const start = <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/stock-counts/new')}>Start a count</Button>;

  return (
    <div>
      <PageHeader title="Stock counts" subtitle="Counted by one person, approved by another. Only then does stock change." actions={<>{s.can('counts.export') && <ExportMenu path="/stock-counts/file" filters={filters} count={list.total} />}{canStart && start}</>} />
      <StatStrip>
        <StatCard label="For you to count" value={n?.mine ?? '—'} hint={n?.late ? `${n.late} past the day` : 'Open sheets'} icon={<ClipboardList />} tone={n?.late ? 'warn' : undefined} />
        <StatCard label="For you to approve" value={n?.decide ?? '—'} hint="Counted and sent" icon={<Hourglass />} tone={n?.decide ? 'warn' : undefined} />
        <StatCard label="Being counted" value={n?.counting ?? '—'} hint={n ? `${n.submitted} wait for approval` : undefined} />
        <StatCard label="Shelf matches system" about="Of all lines counted and approved in the last 90 days, how many were the same as what the system said." value={n?.accuracy == null ? '—' : `${num(n.accuracy)}%`} hint={n?.linesChecked ? `${num(n.linesChecked)} lines in 90 days` : 'After the first approval'} icon={<Target />} />
      </StatStrip>
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search number, name or warehouse" />}>
          <FilterButton count={chosen.length} onClick={() => setFiltering(true)} />
          <SortMenu value={v.sort} onChange={(sort) => F.set({ sort })} options={[{ value: 'newest', label: 'Newest first' }, { value: 'due', label: 'Due first' }, { value: 'differences', label: 'Most differences' }]} />
          <SavedViews list="stock-counts" values={v} onPick={(x) => F.set({ ...F.defaults, ...x })} />
        </Toolbar>
        <QuickFilters value={v.show} onChange={(show) => F.set({ show })} items={[
          { value: '', label: 'All', count: n?.total }, { value: 'mine', label: 'For me to count', count: n?.mine }, { value: 'decide', label: 'For me to approve', count: n?.decide, tone: 'warn' },
          { value: 'counting', label: 'Counting', count: n?.counting }, { value: 'submitted', label: 'Waiting for approval', count: n?.submitted }, { value: 'approved', label: 'Approved', count: n?.approved }, { value: 'cancelled', label: 'Cancelled', count: n?.cancelled },
        ]} />
        {chosen.length > 0 && <ActiveFilters items={chosen} onClear={() => F.set({ locationId: '', from: '', to: '' })} />}
        <DataTable
          rows={list.rows} loading={list.loading} rowKey={(c) => c.id} rowHref={(c) => `/stock-counts/sheets/${c.id}`}
          columns={[
            { key: 'count', header: 'Count', cell: (c) => <><span className="inline-flex flex-wrap items-center gap-2">{c.name ?? c.number}{c.surprise && <Badge tone="brand" dot={false}>By chance</Badge>}</span><span className="block text-xs font-normal text-muted">{c.name ? `${c.number}, ` : ''}started {ago(c.startedAt)}</span></> },
            { key: 'place', header: 'Warehouse', cell: (c) => <>{c.location}{c.dueOn && c.status === 'counting' && <span className={`block text-xs ${c.dueOn < today ? 'text-bad' : 'text-muted'}`}>{c.dueOn < today ? 'Was due' : 'Due'} {day(c.dueOn)}</span>}</> },
            { key: 'progress', header: 'Counted', cell: (c) => <Progress of={c.lines} value={c.counted} /> },
            { key: 'different', header: 'Differences', cell: (c) => (c.different === null ? <span className="text-muted">{c.status === 'submitted' ? 'After approval' : '—'}</span> : c.different ? <span className="font-medium text-warn">{num(c.different)} {c.different === 1 ? 'line' : 'lines'}</span> : c.counted ? <span className="text-ok">None</span> : '—') },
            { key: 'status', header: 'Status', cell: (c) => <><Badge tone={STATUS_TONES[c.status]}>{STATUS_WORDS[c.status]}</Badge><span className="mt-1 block text-xs text-muted">{c.decidedBy ? `by ${c.decidedBy}` : c.submittedBy ? `from ${c.submittedBy}` : c.counters.length ? `with ${c.counters.join(', ')}` : c.recounts && c.status === 'counting' ? 'Sent back' : ''}</span></> },
          ]}
          empty={n?.total
            ? <EmptyState title="No counts match" action={<Button variant="secondary" onClick={() => F.reset(['sort', 'limit'])}>Clear filters</Button>}>Try another search or filter.</EmptyState>
            : <EmptyState art={<Model kind="warehouse" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="No stock counts yet" action={canStart && start}>{canStart ? 'Choose a warehouse. Atlas makes the sheet, somebody counts, and somebody else approves.' : 'Counts show here as soon as somebody starts one for you.'}</EmptyState>}
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>
      <FilterDrawer open={filtering} onClose={() => setFiltering(false)} eyebrow="Stock counts" values={v} defaults={F.defaults} onApply={(x) => F.set(x)}>
        {(draft, set) => (
          <>
            {seesPlaces && <FilterSection title="Where"><SearchSelect label="Warehouse" none="Every warehouse" placeholder="Every warehouse" value={draft.locationId ? ({ id: draft.locationId, label: draft.locationId === v.locationId ? (place?.name ?? 'Chosen warehouse') : (picked.get(draft.locationId) ?? 'Chosen warehouse') } satisfies Option) : null} onChange={(o) => { if (o) picked.set(o.id, o.label); set({ locationId: o?.id ?? '' }); }} url={locationsUrl(s.branchId)} toOption={toPlace} /></FilterSection>}
            <FilterSection title="Started between">
              <div className="grid grid-cols-2 gap-3">
                <Input label="From" type="date" value={draft.from} max={draft.to || undefined} onChange={(e) => set({ from: e.target.value })} />
                <Input label="To" type="date" value={draft.to} min={draft.from || undefined} onChange={(e) => set({ to: e.target.value })} />
              </div>
            </FilterSection>
          </>
        )}
      </FilterDrawer>
    </div>
  );
}
/** Names of warehouses picked in the filter before it is applied. */
const picked = new Map<string, string>();

function Progress({ value, of }: { value: number; of: number }) {
  return (
    <span className="block w-28">
      <span className="text-xs tabular-nums">{num(value)} of {num(of)}</span>
      <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted/20"><span className={`block h-full rounded-full ${value >= of ? 'bg-ok' : 'bg-brand'}`} style={{ width: `${of ? (value / of) * 100 : 0}%` }} /></span>
    </span>
  );
}
