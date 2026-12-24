/** Goods matching: everything that came in must be somewhere. The whole business first, then product by product. */
'use client';
import { useState } from 'react';
import { PackageSearch, Scale, ShieldCheck, ShieldX, Truck } from 'lucide-react';
import { ExportMenu } from '@/components/exports/export-button';
import { useGet } from '@/components/platform/types';
import { locationsUrl, toPlace } from '@/components/stock/pickers';
import { Model } from '@/components/three/lazy';
import { Badge, Button, DataTable, EmptyState, Notice, Option, PageHeader, Pager, Panel, QuickFilters, SavedViews, SearchBox, SearchSelect, SortMenu, StatCard, StatStrip, Toolbar, useUrlFilters } from '@/components/ui';
import { num } from '@/lib/format';
import { useList, useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Losses } from './losses';
import { daysOf, queryOf, SumPanel, When } from './sum';
import { Row, Summary } from './types';

export function MatchingPage() {
  const s = useSession();
  const F = useUrlFilters({ q: '', show: '', locationId: '', period: '', from: '', to: '', sort: 'missing', limit: '20' }, 'goods-matching');
  const v = F.values;
  const [name, setName] = useState('');
  const where = { branchId: s.branchId ?? '', locationId: v.locationId, ...daysOf(v) };
  const { data: n, error } = useGet<Summary>(`/matching/summary?${queryOf(where)}`);
  const { data: seal } = useGet<{ ok: boolean; records: number; problems: unknown[] }>('/chain/verify');
  const filters = { q: v.q, show: v.show, sort: v.sort, ...where };
  const list = useList<Row>('/matching', filters, Number(v.limit) || 20);
  const seesPlaces = s.moduleOn('locations') && s.can('locations.view');
  const place = useRecords<{ id: string; name: string }>('/locations', seesPlaces && v.locationId ? [v.locationId] : [])[v.locationId];
  const at: Option | null = v.locationId ? { id: v.locationId, label: place?.name ?? (name || 'Chosen warehouse') } : null;
  const keep = queryOf({ locationId: v.locationId, period: v.period, from: v.from, to: v.to });

  return (
    <div>
      <PageHeader title="Goods matching" subtitle="Everything that came in must be somewhere: in a warehouse, on the road, delivered, damaged, or missing." actions={s.can('chain.export') && <ExportMenu path="/matching/file" filters={filters} count={list.total} />} />
      <div className="flex flex-wrap items-start justify-between gap-x-4">
        <When value={v} onChange={(x) => F.set({ period: x.period, from: x.from, to: x.to })} />
        {seesPlaces && <div className="mb-4 w-full sm:w-64"><SearchSelect label="Warehouse" hideLabel none="Every warehouse" placeholder="Every warehouse" value={at} onChange={(o) => { setName(o?.label ?? ''); F.set({ locationId: o?.id ?? '' }); }} url={locationsUrl(s.branchId)} toOption={toPlace} /></div>}
      </div>
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <SumPanel sum={n?.sum} title={at ? `Where everything is, for ${at.label}` : 'Where everything is'} />
      <StatStrip>
        <StatCard label="Products that match" about="Everything that came in is accounted for: still in a warehouse, on the road, delivered, used or written down as damaged." value={n ? `${num(n.counts.matched)} of ${num(n.products)}` : '—'} hint="With nothing missing" icon={<Scale />} />
        <StatCard label="Products with goods missing" about="Products where less was counted or delivered than there should be. It does not say who is to blame." value={n ? num(n.counts.short) : '—'} hint={n?.counts.short ? 'Open one to see who and where' : 'All good'} icon={<PackageSearch />} tone={n?.counts.short ? 'bad' : undefined} />
        <StatCard label="Products on the road" value={n ? num(n.counts.road) : '—'} hint="Between warehouses or to customers" icon={<Truck />} />
        <StatCard label="Sealed counts" about="Each two-person count and proof of delivery is sealed. If somebody changes one afterwards, the seal no longer fits and it shows here." value={seal ? (seal.ok ? num(seal.records) : `${num(seal.problems.length)} changed`) : '—'} hint={!seal ? undefined : !seal.records ? 'Two-person counts and proofs are sealed here' : seal.ok ? 'None was changed afterwards' : 'Changed after they were confirmed'} icon={seal && !seal.ok ? <ShieldX /> : <ShieldCheck />} tone={seal && !seal.ok ? 'bad' : undefined} />
      </StatStrip>
      {n && <Losses data={n} />}
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search product or SKU" />}>
          <SortMenu value={v.sort} onChange={(sort) => F.set({ sort })} options={[{ value: 'missing', label: 'Most missing' }, { value: 'rate', label: 'Highest share missing' }, { value: 'total', label: 'Most goods' }, { value: 'name', label: 'Name' }]} />
          <SavedViews list="goods-matching" values={v} onPick={(x) => F.set({ ...F.defaults, ...x })} />
        </Toolbar>
        <QuickFilters value={v.show} onChange={(show) => F.set({ show })} items={[
          { value: '', label: 'All', count: n?.products }, { value: 'short', label: 'Goods missing', count: n?.counts.short, tone: 'bad' }, { value: 'damaged', label: 'Damaged', count: n?.counts.damaged, tone: 'warn' },
          { value: 'road', label: 'On the road', count: n?.counts.road }, { value: 'matched', label: 'Match', count: n?.counts.matched },
          ...(n?.counts.unexplained || v.show === 'unexplained' ? [{ value: 'unexplained', label: 'Not explained', count: n?.counts.unexplained, tone: 'bad' as const }] : []),
        ]} />
        <DataTable
          rows={list.rows} loading={list.loading} rowKey={(r) => r.productId} rowHref={(r) => `/goods-matching/products/${r.productId}${keep && `?${keep}`}`}
          columns={[
            { key: 'product', header: 'Product', cell: (r) => <>{r.name}<span className="block text-xs font-normal text-muted">{r.sku}</span></> },
            { key: 'total', header: 'To account for', about: 'What there was at the start, plus everything that came in. The columns after it say where it went.', align: 'right', cell: (r) => `${num(r.total)} ${r.unitCode}` },
            { key: 'warehouses', header: 'Warehouses', align: 'right', cell: (r) => num(r.warehouses) },
            { key: 'road', header: 'Road', align: 'right', cell: (r) => num(r.road) },
            { key: 'delivered', header: 'Delivered', align: 'right', cell: (r) => num(r.delivered) },
            ...(n?.sum.used ? [{ key: 'used', header: 'Used', align: 'right' as const, cell: (r: Row) => num(r.used) }] : []),
            { key: 'damaged', header: 'Damaged', align: 'right', cell: (r) => <span className={r.damaged ? 'text-warn' : 'text-muted'}>{num(r.damaged)}</span> },
            { key: 'missing', header: 'Missing', align: 'right', cell: (r) => <span className={r.missing ? 'font-semibold text-bad' : 'text-muted'}>{num(r.missing)}</span> },
            { key: 'status', header: 'Status', cell: (r) => <MatchBadge r={r} /> },
          ]}
          empty={n?.products
            ? <EmptyState title="No products match" action={<Button variant="secondary" onClick={() => F.set({ q: '', show: '' })}>Clear filters</Button>}>Try another search or filter.</EmptyState>
            : <EmptyState art={<Model kind="warehouse" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="Nothing to match yet">As soon as goods are made, received or moved, they are followed here to the last unit.</EmptyState>}
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>
    </div>
  );
}

export function MatchBadge({ r }: { r: { missing: number; rate: number; unexplained: number } }) {
  return r.unexplained ? <Badge tone="bad">Not explained</Badge> : r.missing > 0 ? <Badge tone="bad">{r.rate < 0.01 ? 'Short' : `${num(r.rate)}% short`}</Badge> : <Badge tone="ok">Matches</Badge>;
}
