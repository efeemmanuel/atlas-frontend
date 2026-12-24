/** Products: list, search, add and edit. Products belong to the whole business, not to a branch. */
'use client';
import { BellOff, CalendarClock, Layers, Package, Plus, Tags } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { StatusAction } from '@/components/status-action';
import { useCanSetCosts, useCanSetPrices } from '@/components/products/prices';
import { inTreeOrder, TreeCategory } from '@/components/products/categories';
import { Model } from '@/components/three/lazy';
import { ImportButton } from '@/components/imports/import-button';
import { ExportButton } from '@/components/exports/export-button';
import { ActiveFilters, ChoiceChips, FilterButton, FilterDrawer, FilterSection, QuickFilters, SavedViews, SearchBox, SortMenu, StatCard, StatStrip, Toolbar, useSummary, useUrlFilters } from '@/components/ui';
import { Badge, Button, DataTable, EmptyState, FormDrawer, Input, ListSelect, Notice, PageHeader, Pager, Panel, Select, Switch, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { exactMoney, num } from '@/lib/format';
import { number, text, useForm, useList, useOpenFromAddress, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

interface Product {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  categoryId: string | null;
  unitCode: string;
  barcode: string | null;
  isBatchTracked: boolean;
  hasExpiry: boolean;
  reorderLevel: number | null;
  weightKg: number | null;
  volumeM3: number | null;
  /** Null: not set, or not theirs to see. */
  price: number | null;
  /** Null: not known, or hidden. */
  costPrice: number | null;
  kind: 'goods' | 'material';
  status: 'active' | 'inactive';
}
interface Unit { code: string; name: string }

type Summary = { total: number; active: number; inactive: number; batch: number; expiry: number; no_reorder: number; no_price: number; no_cost: number };
const KINDS = [{ value: '', label: 'Any' }, { value: 'goods', label: 'Goods' }, { value: 'material', label: 'Raw materials' }];
const TRAITS = [{ value: '', label: 'Any' }, { value: 'batch', label: 'Batch-tracked' }, { value: 'expiry', label: 'Has expiry dates' }, { value: 'no_reorder', label: 'No reorder level' }, { value: 'no_price', label: 'No price' }, { value: 'no_cost', label: 'No cost price' }];

export default function ProductsPage() {
  const s = useSession();
  const router = useRouter();
  const F = useUrlFilters({ q: '', status: '', categoryId: '', unitCode: '', kind: '', trait: '', sort: 'name', limit: '20' }, 'products');
  const v = F.values;
  const [panel, setPanel] = useState(false);
  const [open, setOpen] = useState<Product | 'new' | null>(null);
  const [categories, setCategories] = useState<TreeCategory[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [setupError, setSetupError] = useState('');
  const filters = { search: v.q, categoryId: v.categoryId, status: v.status, unitCode: v.unitCode, kind: v.kind, trait: v.trait, sort: v.sort };
  const list = useList<Product>('/products', filters, Number(v.limit) || 20);
  const summary = useSummary<Summary>('/products/summary', '', list.rows);
  const [openError, setOpenError] = useState('');

  useEffect(() => {
    Promise.all([api('/product-categories'), api('/units')])
      .then(([c, u]) => {
        setCategories(inTreeOrder(c));
        setUnits(u);
      })
      .catch((e) => setSetupError(e.message));
  }, []);

  const canAdd = s.can('products.create');
  useOpenFromAddress<Product>('/products', setOpen, setOpenError, () => canAdd && setOpen('new'));
  const seesPrices = s.can('private.prices');
  const setsPrices = useCanSetPrices();
  const setsCosts = useCanSetCosts();
  const done = () => {
    setOpen(null);
    list.reload();
  };
  const tags = [
    ...(v.categoryId ? [{ key: 'cat', label: `Category: ${categories.find((c) => c.id === v.categoryId)?.path ?? '…'}`, onRemove: () => F.set({ categoryId: '' }) }] : []),
    ...(v.unitCode ? [{ key: 'unit', label: `Unit: ${units.find((u) => u.code === v.unitCode)?.name ?? v.unitCode}`, onRemove: () => F.set({ unitCode: '' }) }] : []),
    ...(v.kind ? [{ key: 'kind', label: KINDS.find((k) => k.value === v.kind)?.label ?? '', onRemove: () => F.set({ kind: '' }) }] : []),
    ...(v.trait ? [{ key: 'trait', label: TRAITS.find((t) => t.value === v.trait)?.label ?? '', onRemove: () => F.set({ trait: '' }) }] : []),
  ];
  const filtered = !!(v.q || v.status || tags.length);

  return (
    <div>
      <PageHeader title="Products" subtitle="Everything your business stocks and sells" actions={<><ImportButton kind="products" /><ExportButton list="products" filters={filters} count={list.total} />{(setsPrices || setsCosts) && <Button variant="secondary" icon={<Tags className="h-4 w-4" />} onClick={() => router.push('/products/prices')}>Prices</Button>}{canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen('new')}>Add product</Button>}</>} />
      <StatStrip>
        <StatCard label="Active products" value={summary?.active ?? '—'} hint={summary ? `${summary.total} in total` : undefined} icon={<Package />} />
        <StatCard label="Batch-tracked" value={summary?.batch ?? '—'} hint="Stock kept by batch" icon={<Layers />} />
        <StatCard label="With expiry dates" value={summary?.expiry ?? '—'} hint="Picked first-expiry-first-out" icon={<CalendarClock />} />
        <StatCard label="No reorder level" value={summary?.no_reorder ?? '—'} hint="Never flagged as low" icon={<BellOff />} tone={summary?.no_reorder ? 'warn' : undefined} />
      </StatStrip>
      {(list.error || setupError || openError) && <div className="mb-4"><Notice>{list.error || setupError || openError}</Notice></div>}

      <Panel pad={false}>
        <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search name, SKU or barcode" />}>
          <FilterButton count={tags.length} onClick={() => setPanel(true)} />
          <SortMenu value={v.sort} onChange={(sort) => F.set({ sort })} options={[{ value: 'name', label: 'Name A–Z' }, { value: 'sku', label: 'SKU' }, { value: 'newest', label: 'Newest first' }]} />
          <SavedViews list="products" values={v} onPick={(vals) => F.set({ ...F.defaults, ...vals })} />
        </Toolbar>
        <QuickFilters
          value={v.status}
          onChange={(status) => F.set({ status })}
          items={[
            { value: '', label: 'All', count: summary?.total },
            { value: 'active', label: 'Active', count: summary?.active },
            { value: 'inactive', label: 'Inactive', count: summary?.inactive },
          ]}
        />
        <ActiveFilters items={tags} onClear={() => F.reset(['sort', 'limit', 'status'])} />
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(p) => p.id}
          onRowClick={setOpen}
          columns={[
            { key: 'name', header: 'Product', cell: (p) => <span className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-ctl bg-brand-soft text-fg"><Package className="h-4 w-4" /></span><span><span className="font-medium">{p.name}</span><span className="block text-xs text-muted">{p.sku}</span></span></span> },
            { key: 'category', header: 'Category', cell: (p) => categories.find((c) => c.id === p.categoryId)?.name ?? '—' },
            { key: 'unit', header: 'Unit', cell: (p) => units.find((u) => u.code === p.unitCode)?.name ?? p.unitCode },
            ...(seesPrices ? [{ key: 'price', header: 'Price', align: 'right' as const, cell: (p: Product) => (p.price == null ? <span className={s.branding.protection.prices ? 'text-warn' : 'text-muted'}>Not set</span> : <span className="tabular-nums">{exactMoney(p.price, s.branding.currency)}</span>) }] : []),
            { key: 'barcode', header: 'Barcode', cell: (p) => p.barcode ?? '—' },
            { key: 'reorder', header: 'Reorder level', about: 'When stock falls to this number, Atlas says it is low.', align: 'right', cell: (p) => (p.reorderLevel == null ? '—' : num(p.reorderLevel)) },
            { key: 'status', header: 'Status', cell: (p) => <span className="flex flex-wrap gap-1.5"><Badge status={p.status} />{p.isBatchTracked && <Badge tone="info" dot={false}>Batches</Badge>}</span> },
          ]}
          empty={
            filtered ? (
              <EmptyState title="No products match" action={<Button variant="secondary" onClick={() => F.reset(['sort', 'limit'])}>Clear filters</Button>}>Try another search or fewer filters.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="parcel" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="No products yet" action={canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen('new')}>Add product</Button>}>{canAdd ? 'Add your first product to start taking orders.' : 'Products appear here once someone adds them.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>

      <FilterDrawer open={panel} onClose={() => setPanel(false)} eyebrow="Products" values={v} defaults={F.defaults} onApply={(d) => F.set(d)}>
        {(d, set) => (
          <>
            <FilterSection title="Status">
              <ChoiceChips label="Status" value={d.status} onChange={(status) => set({ status })} items={[{ value: '', label: 'Any status' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} />
            </FilterSection>
            <FilterSection title="Category and unit">
              {categories.length > 0 && <ListSelect label="Category" none="All categories" options={categories.map((c) => ({ id: c.id, label: c.path }))} value={d.categoryId} onChange={(categoryId) => set({ categoryId })} />}
              <Select label="Unit" value={d.unitCode} onChange={(e) => set({ unitCode: e.target.value })}>
                <option value="">Any unit</option>
                {units.map((u) => <option key={u.code} value={u.code}>{u.name}</option>)}
              </Select>
            </FilterSection>
            <FilterSection title="Tracking" hint="How stock of the product is kept.">
              <ChoiceChips label="Kind" value={d.kind} onChange={(kind) => set({ kind })} items={KINDS} />
              <ChoiceChips label="Tracking" value={d.trait} onChange={(trait) => set({ trait })} items={TRAITS.filter((t) => (t.value !== 'no_price' || seesPrices) && (t.value !== 'no_cost' || s.can('private.costs')))} />
            </FilterSection>
          </>
        )}
      </FilterDrawer>

      {open && <ProductForm key={open === 'new' ? 'new' : open.id} product={open === 'new' ? null : open} categories={categories} units={units} onClose={() => setOpen(null)} onDone={done} />}
    </div>
  );
}

function ProductForm({ product: p, categories, units, onClose, onDone }: { product: Product | null; categories: TreeCategory[]; units: Unit[]; onClose: () => void; onDone: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const readOnly = !!p && !s.can('products.edit');
  const { f, set, bind, dirty } = useForm({
    name: p?.name ?? '',
    sku: p?.sku ?? '',
    unitCode: p?.unitCode ?? '',
    categoryId: p?.categoryId ?? '',
    barcode: p?.barcode ?? '',
    description: p?.description ?? '',
    isBatchTracked: p?.isBatchTracked ?? false,
    hasExpiry: p?.hasExpiry ?? false,
    reorderLevel: p?.reorderLevel?.toString() ?? '',
    weightKg: p?.weightKg?.toString() ?? '',
    volumeM3: p?.volumeM3?.toString() ?? '',
    price: p?.price?.toString() ?? '',
    cost: p?.costPrice?.toString() ?? '',
    kind: p?.kind ?? 'goods',
  });
  // A price has its own permission, and is saved on its own.
  const setsPrices = useCanSetPrices();
  const setsCosts = useCanSetCosts();

  const save = () =>
    run(async () => {
      const body = {
        name: f.name,
        sku: f.sku,
        unitCode: f.unitCode,
        categoryId: text(f.categoryId),
        barcode: text(f.barcode),
        description: text(f.description),
        kind: f.kind,
        isBatchTracked: f.isBatchTracked,
        hasExpiry: f.hasExpiry,
        reorderLevel: number(f.reorderLevel),
        weightKg: number(f.weightKg),
        volumeM3: number(f.volumeM3),
      };
      const saved = readOnly && p ? p : await api<Product>(p ? `/products/${p.id}` : '/products', { method: p ? 'PATCH' : 'POST', body });
      const price = number(f.price) ?? null;
      if (setsPrices && price !== (p?.price ?? null)) await api('/products/prices', { method: 'PUT', body: { prices: [{ id: saved.id, price }] } });
      const cost = number(f.cost);
      if (setsCosts && cost !== (p?.costPrice ?? null)) await api('/products/costs', { method: 'PUT', body: { costs: [{ id: saved.id, cost }] } });
      toast(p ? `${f.name} saved.` : `${f.name} added.`);
      onDone();
    });

  return (
    <FormDrawer
      title={p ? p.name : 'Add product'}
      submitLabel={p ? 'Save' : 'Add product'}
      onClose={onClose}
      onSubmit={save}
      busy={busy}
      error={error}
      dirty={dirty}
      readOnly={readOnly}
      actions={p && s.can('products.deactivate') && <StatusAction path={`/products/${p.id}`} name={p.name} active={p.status === 'active'} explain="It stays on past records but can't go on new orders. You can activate it again later." onDone={onDone} />}
    >
      <Input label="Name" required maxLength={200} {...bind('name')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="SKU" required maxLength={40} help="Your code for it, e.g. IND-40" {...bind('sku')} />
        <ListSelect label="Unit" required options={units.map((u) => ({ id: u.code, label: u.name, note: u.code }))} value={f.unitCode} onChange={(unitCode) => set({ unitCode })} />
        {categories.length > 0 && (
          <ListSelect label="Category" none="None" options={categories.filter((c) => c.isActive || c.id === p?.categoryId).map((c) => ({ id: c.id, label: c.path }))} value={f.categoryId} onChange={(categoryId) => set({ categoryId })} />
        )}
        <Input label="Barcode" maxLength={50} {...bind('barcode')} />
      </div>
      <Select label="What it is" help="Raw materials include packaging and labels" {...bind('kind')}><option value="goods">Goods for sale</option><option value="material">Raw material</option></Select>
      {f.kind === 'material' ? null : setsPrices ? <Input label={`Price (${s.branding.currency})`} type="number" min={0} step="0.01" help="What one unit sells for" {...bind('price')} /> : s.can('private.prices') && p?.price != null && <p className="text-sm text-muted">Sells for <span className="font-medium tabular-nums text-fg">{exactMoney(p.price, s.branding.currency)}</span></p>}
      {setsCosts ? <Input label={`Cost price (${s.branding.currency})`} type="number" min={0} step="0.0001" help="What one unit costs you. Receiving goods at a known cost keeps this up to date." {...bind('cost')} /> : p?.costPrice != null && <p className="text-sm text-muted">Costs you <span className="font-medium tabular-nums text-fg">{exactMoney(p.costPrice, s.branding.currency)}</span></p>}
      <Textarea label="Description" maxLength={1000} {...bind('description')} />
      <Switch label="Track batches" help="Record a batch number each time stock comes in." disabled={readOnly} checked={f.isBatchTracked} onChange={(on) => set({ isBatchTracked: on, ...(!on && { hasExpiry: false }) })} />
      <Switch label="Has expiry dates" help={f.isBatchTracked ? 'The oldest expiry ships first.' : 'Turn on batch tracking first.'} disabled={readOnly || !f.isBatchTracked} checked={f.hasExpiry} onChange={(on) => set({ hasExpiry: on })} />
      <Input label="Reorder level" type="number" min={0} step="0.001" help="Stock at or below this is low" {...bind('reorderLevel')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Weight per unit (kg)" type="number" min={0} step="0.001" {...bind('weightKg')} />
        <Input label="Volume per unit (m³)" type="number" min={0} step="0.0001" {...bind('volumeM3')} />
      </div>
    </FormDrawer>
  );
}
