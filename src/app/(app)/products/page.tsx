/** Products: list, search, add and edit. Products belong to the whole business, not to a branch. */
'use client';
import { Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StatusAction } from '@/components/status-action';
import { inTreeOrder, TreeCategory } from '@/components/products/categories';
import { Model } from '@/components/three/lazy';
import { ImportButton } from '@/components/imports/import-button';
import { Badge, Button, DataTable, EmptyState, FormDrawer, Input, ListSelect, Notice, PageHeader, Pager, Panel, Select, Switch, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { num } from '@/lib/format';
import { number, text, useDebounced, useForm, useList, useOpenFromAddress, useSave } from '@/lib/records';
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
  status: 'active' | 'inactive';
}
interface Unit { code: string; name: string }

export default function ProductsPage() {
  const s = useSession();
  const [q, setQ] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState<Product | 'new' | null>(null);
  const [categories, setCategories] = useState<TreeCategory[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [setupError, setSetupError] = useState('');
  const list = useList<Product>('/products', { search: useDebounced(q).trim(), categoryId, status });
  const [openError, setOpenError] = useState('');
  useOpenFromAddress<Product>('/products', setOpen, setOpenError);

  useEffect(() => {
    Promise.all([api('/product-categories'), api('/units')])
      .then(([c, u]) => {
        setCategories(inTreeOrder(c));
        setUnits(u);
      })
      .catch((e) => setSetupError(e.message));
  }, []);

  const filtered = !!(q || categoryId || status);
  const canAdd = s.can('products.create');
  const done = () => {
    setOpen(null);
    list.reload();
  };

  return (
    <div>
      <PageHeader title="Products" subtitle="Everything your business stocks and sells" actions={<><ImportButton kind="products" />{canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen('new')}>Add product</Button>}</>} />
      {(list.error || setupError || openError) && <div className="mb-4"><Notice>{list.error || setupError || openError}</Notice></div>}

      <Panel pad={false}>
        <div className="flex flex-wrap gap-3 border-b border-line p-4">
          <div className="min-w-56 flex-1"><Input type="search" aria-label="Search products" placeholder="Search name, SKU or barcode" maxLength={100} icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {categories.length > 0 && (
            <div className="w-44">
              <ListSelect label="Category" hideLabel none="All categories" options={categories.map((c) => ({ id: c.id, label: c.path }))} value={categoryId} onChange={setCategoryId} />
            </div>
          )}
          <div className="w-36">
            <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Any status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
        </div>
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(p) => p.id}
          onRowClick={setOpen}
          columns={[
            { key: 'name', header: 'Product', cell: (p) => <><span className="font-medium">{p.name}</span><span className="block text-xs text-muted">{p.sku}</span></> },
            { key: 'category', header: 'Category', cell: (p) => categories.find((c) => c.id === p.categoryId)?.name ?? '—' },
            { key: 'unit', header: 'Unit', cell: (p) => units.find((u) => u.code === p.unitCode)?.name ?? p.unitCode },
            { key: 'barcode', header: 'Barcode', cell: (p) => p.barcode ?? '—' },
            { key: 'reorder', header: 'Reorder level', align: 'right', cell: (p) => (p.reorderLevel == null ? '—' : num(p.reorderLevel)) },
            { key: 'status', header: 'Status', cell: (p) => <Badge status={p.status} /> },
          ]}
          empty={
            filtered ? (
              <EmptyState title="No products match">Try another search or clear the filters.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="parcel" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="No products yet">{canAdd ? 'Add your first product to start taking orders.' : 'Products appear here once someone adds them.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>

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
  });

  const save = () =>
    run(async () => {
      const body = {
        name: f.name,
        sku: f.sku,
        unitCode: f.unitCode,
        categoryId: text(f.categoryId),
        barcode: text(f.barcode),
        description: text(f.description),
        isBatchTracked: f.isBatchTracked,
        hasExpiry: f.hasExpiry,
        reorderLevel: number(f.reorderLevel),
        weightKg: number(f.weightKg),
        volumeM3: number(f.volumeM3),
      };
      await api(p ? `/products/${p.id}` : '/products', { method: p ? 'PATCH' : 'POST', body });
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
      actions={p && !readOnly && <StatusAction path={`/products/${p.id}`} name={p.name} active={p.status === 'active'} explain="It stays on past records but can't go on new orders. You can activate it again later." onDone={onDone} />}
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
