/** Orders: stat cards, quick chips, search, full filters, saved views, sort and paging. A row opens the order. */
'use client';
import { CircleDollarSign, ClipboardList, PackageCheck, Plus, Truck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ExportButton } from '@/components/exports/export-button';
import { useCanWriteOrders } from '@/components/orders/access';
import { Named, Order, period, STATUSES } from '@/components/orders/types';
import { Model } from '@/components/three/lazy';
import {
  ActiveFilters, Avatar, Badge, Button, ChoiceChips, DataTable, EmptyState, FilterButton, FilterDrawer, FilterSection, Input, MultiChips, Notice, PageHeader, Pager, Panel,
  QuickFilters, DATE_PRESETS, presetRange, SavedViews, SearchBox, SearchSelect, SortMenu, StatCard, StatStrip, Toolbar, useUrlFilters,
} from '@/components/ui';
import { api } from '@/lib/api';
import { day, exactMoney, money, words } from '@/lib/format';
import { useList, useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';

type Summary = { byStatus: Record<string, number>; total: number; openValue: number };

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'order_date', label: 'Order date' },
  { value: 'delivery', label: 'Delivery soonest' },
  { value: 'total_desc', label: 'Highest total' },
  { value: 'total_asc', label: 'Lowest total' },
];
const OPEN = 'draft,confirmed,processing,partially_fulfilled';
const DATES = DATE_PRESETS;

export default function OrdersPage() {
  const s = useSession();
  const router = useRouter();
  const F = useUrlFilters({ q: '', chip: '', statuses: '', customerId: '', when: '', from: '', to: '', minTotal: '', maxTotal: '', sort: 'newest', limit: '20' }, 'orders');
  const v = F.values;
  const [panel, setPanel] = useState(false);
  const [summary, setSummary] = useState<Summary>();
  const dates = presetRange(v.when, v.from, v.to);
  const statuses = v.chip === 'open' ? OPEN : v.chip === 'discount' ? 'draft' : v.chip ? v.chip : v.statuses;

  const filters = { q: v.q, statuses, discount: v.chip === 'discount' ? 'waiting' : '', customerId: v.customerId, from: dates.from, to: dates.to, minTotal: v.minTotal, maxTotal: v.maxTotal, sort: v.sort, branchId: s.branchId };
  const list = useList<Order>('/orders', filters, Number(v.limit) || 20);
  const seesPrices = s.can('private.prices');
  const canSeeCustomers = s.can('partners.view');
  const customers = useRecords<Named>('/partners', canSeeCustomers ? [...(list.rows ?? []).map((o) => o.customerPartnerId), v.customerId] : []);

  useEffect(() => {
    let live = true;
    api<Summary>(`/orders/summary${s.branchId ? `?branchId=${s.branchId}` : ''}`).then((r) => live && setSummary(r), () => {});
    return () => {
      live = false;
    };
  }, [s.branchId, list.rows]);

  const branch = s.branches.find((b) => b.id === s.branchId);
  const canAdd = useCanWriteOrders() && s.branches.some((b) => b.status === 'active');
  const n = (k: string) => summary?.byStatus[k] ?? null;
  const openCount = summary ? OPEN.split(',').reduce((t, k) => t + (summary.byStatus[k] ?? 0), 0) : null;
  const cur = list.rows?.[0]?.currency ?? 'NGN';

  const tags = [
    ...(v.statuses && !v.chip ? [{ key: 'statuses', label: `Status: ${v.statuses.split(',').map(words).join(', ')}`, onRemove: () => F.set({ statuses: '' }) }] : []),
    ...(v.customerId ? [{ key: 'customer', label: `Customer: ${customers[v.customerId]?.name ?? '…'}`, onRemove: () => F.set({ customerId: '' }) }] : []),
    ...(v.when ? [{ key: 'when', label: v.when === 'custom' ? `Ordered ${v.from || '…'} to ${v.to || '…'}` : `Ordered: ${DATES.find((d) => d.value === v.when)?.label}`, onRemove: () => F.set({ when: '', from: '', to: '' }) }] : []),
    ...(v.minTotal || v.maxTotal ? [{ key: 'total', label: `Total ${v.minTotal ? `from ${money(Number(v.minTotal), cur)}` : ''}${v.minTotal && v.maxTotal ? ' ' : ''}${v.maxTotal ? `up to ${money(Number(v.maxTotal), cur)}` : ''}`, onRemove: () => F.set({ minTotal: '', maxTotal: '' }) }] : []),
  ];
  const filtered = !!(v.q || statuses || tags.length);

  return (
    <div>
      <PageHeader title="Orders" subtitle={branch ? `Customer orders for ${branch.name}` : 'What customers have ordered'} actions={<><ExportButton list="orders" filters={filters} count={list.total} />{canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/orders/new')}>New order</Button>}</>} />

      <StatStrip>
        <StatCard label="All orders" value={summary?.total ?? '—'} hint="Every status" icon={<ClipboardList />} />
        <StatCard label="Open" value={openCount ?? '—'} hint="Draft to part-delivered" icon={<Truck />} />
        <StatCard label="Fulfilled" value={n('fulfilled') ?? '—'} hint="Delivered in full" icon={<PackageCheck />} />
        {seesPrices && <StatCard label="Open value" about="The full value of every order that is not delivered in full or cancelled, also of what was already sent." value={summary ? money(summary.openValue, cur) : '—'} hint="Still to deliver" icon={<CircleDollarSign />} />}
      </StatStrip>

      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}

      <Panel pad={false}>
        <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search order number or customer reference" />}>
          <FilterButton count={F.count(['q', 'chip', 'sort', 'limit'])} onClick={() => setPanel(true)} />
          <SortMenu value={v.sort} onChange={(sort) => F.set({ sort })} options={seesPrices ? SORTS : SORTS.filter((x) => !x.value.startsWith('total'))} />
          <SavedViews list="orders" values={v} onPick={(vals) => F.set({ ...F.defaults, ...vals })} />
        </Toolbar>
        <QuickFilters
          value={v.chip}
          onChange={(chip) => F.set({ chip, statuses: '' })}
          items={[
            { value: '', label: 'All', count: summary?.total },
            { value: 'open', label: 'Open', count: openCount },
            { value: 'draft', label: 'Draft', count: n('draft'), tone: 'info' },
            ...(s.branding.protection.prices ? [{ value: 'discount', label: 'Discount to approve', tone: 'warn' as const }] : []),
            { value: 'confirmed', label: 'Confirmed', count: n('confirmed') },
            { value: 'processing', label: 'Processing', count: n('processing') },
            { value: 'partially_fulfilled', label: 'Part delivered', count: n('partially_fulfilled'), tone: 'warn' },
            { value: 'fulfilled', label: 'Fulfilled', count: n('fulfilled') },
            { value: 'cancelled', label: 'Cancelled', count: n('cancelled') },
          ]}
        />
        <ActiveFilters items={tags} onClear={() => F.reset(['sort', 'limit'])} />
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(o) => o.id}
          rowHref={(o) => `/orders/${o.id}`}
          columns={[
            { key: 'number', header: 'Order', cell: (o) => <><span className="font-medium">{o.number}</span>{o.customerReference && <span className="block text-xs text-muted">{o.customerReference}</span>}</> },
            ...(canSeeCustomers ? [{ key: 'customer', header: 'Customer', cell: (o: Order) => {
              const c = customers[o.customerPartnerId];
              return o.customerPartnerId in customers ? (c ? <span className="flex items-center gap-2.5"><Avatar name={c.name} size="sm" />{c.name}</span> : '—') : '…';
            } }] : []),
            ...(s.branches.length > 1 ? [{ key: 'branch', header: 'Branch', cell: (o: Order) => s.branches.find((b) => b.id === o.branchId)?.name ?? '—' }] : []),
            { key: 'date', header: 'Order date', cell: (o) => day(o.orderDate) },
            { key: 'expected', header: 'Expected delivery', cell: (o) => period(o) },
            ...(seesPrices ? [{ key: 'total', header: 'Total', align: 'right' as const, cell: (o: Order) => <span className="tabular-nums">{exactMoney(o.total, o.currency)}</span> }] : []),
            { key: 'status', header: 'Status', cell: (o) => <><Badge status={o.status}>{words(o.status)}</Badge>{o.status === 'draft' && ['waiting', 'refused'].includes(o.discountStatus) && <span className={`mt-1 block text-xs ${o.discountStatus === 'refused' ? 'text-bad' : 'text-warn'}`}>{o.discountStatus === 'refused' ? 'Discount refused' : 'Discount to approve'}</span>}</> },
          ]}
          empty={
            filtered ? (
              <EmptyState title="No orders match" action={<Button variant="secondary" onClick={() => F.reset(['sort', 'limit'])}>Clear filters</Button>}>Try another search or fewer filters.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="truck" show3d={s.branding.show3d} motion={s.motion} size={120} />} title={branch ? `No orders for ${branch.name}` : 'No orders yet'}>{canAdd ? 'Create an order to get your first delivery moving.' : 'Orders appear here once someone creates them.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>

      <FilterDrawer open={panel} onClose={() => setPanel(false)} eyebrow="Orders" values={v} defaults={F.defaults} onApply={(d) => F.set({ ...d, chip: d.statuses ? '' : v.chip })}>
        {(d, set) => (
          <>
            <FilterSection title="Status" hint="Pick one or more.">
              <MultiChips label="Status" value={d.statuses} onChange={(statuses) => set({ statuses })} items={STATUSES.map((k) => ({ value: k, label: words(k) }))} />
            </FilterSection>
            {canSeeCustomers && (
              <FilterSection title="Customer">
                <div className="sm:col-span-2">
                  <SearchSelect label="Customer" hideLabel none="Any customer" url={(q) => `/partners?role=customer&q=${q}`} toOption={(c: Named) => ({ id: c.id, label: c.name })} value={d.customerId ? { id: d.customerId, label: customers[d.customerId]?.name ?? d.customerLabel ?? '…' } : null} onChange={(c) => set({ customerId: c?.id ?? '', customerLabel: c?.label ?? '' })} placeholder="Search customers" />
                </div>
              </FilterSection>
            )}
            <FilterSection title="Order date">
              <ChoiceChips label="Order date" value={d.when} onChange={(when) => set({ when })} items={DATES} />
              {d.when === 'custom' && (
                <>
                  <Input type="date" label="From" value={d.from} max={d.to || undefined} onChange={(e) => set({ from: e.target.value })} />
                  <Input type="date" label="To" value={d.to} min={d.from || undefined} onChange={(e) => set({ to: e.target.value })} />
                </>
              )}
            </FilterSection>
            {seesPrices && <FilterSection title="Order total" hint={`In ${cur}.`}>
              <Input type="number" min={0} label="At least" placeholder="0" value={d.minTotal} onChange={(e) => set({ minTotal: e.target.value })} />
              <Input type="number" min={0} label="At most" placeholder="Any" value={d.maxTotal} onChange={(e) => set({ maxTotal: e.target.value })} />
            </FilterSection>}
          </>
        )}
      </FilterDrawer>
    </div>
  );
}
