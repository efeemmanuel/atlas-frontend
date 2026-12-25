/** What is in stock now, per product, location and batch. A row opens the product's totals per location. */
'use client';
import { useEffect, useState } from 'react';
import { Model } from '@/components/three/lazy';
import { ActiveFilters, Badge, Button, DataTable, Drawer, EmptyState, Fact, Facts, FilterButton, FilterDrawer, FilterSection, Notice, Option, Pager, QuickFilters, SearchBox, SearchSelect, SortMenu, Skeleton, Toolbar } from '@/components/ui';
import { api } from '@/lib/api';
import { day, num } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';
import { locationsUrl, productsUrl, toPlace, toProduct, useCanAdjust, usePlainStock } from './pickers';
import { PutRight } from './put-right';

export interface Row {
  productId: string;
  sku: string;
  productName: string;
  unitCode: string;
  locationId: string;
  locationName: string;
  batchId: string | null;
  batchNumber: string | null;
  expiresAt: string | null;
  expired: boolean;
  recalled: boolean;
  onHand: number;
  reserved: number;
  available: number;
  lowStock: boolean;
}

export interface StockFilters {
  product: Option | null;
  setProduct: (p: Option | null) => void;
  location: Option | null;
  setLocation: (l: Option | null) => void;
}

/** Product and location pickers, shared by Levels and Movements. */
export function PlaceFilters({ product, setProduct, location, setLocation }: StockFilters) {
  const s = useSession();
  return (
    <>
      {s.can('products.view') && <div className="min-w-52 flex-1 sm:max-w-72"><SearchSelect label="Product" hideLabel none="All products" placeholder="All products" value={product} onChange={setProduct} url={productsUrl} toOption={toProduct} /></div>}
      {s.can('locations.view') && <div className="min-w-52 flex-1 sm:max-w-72"><SearchSelect label="Warehouse" hideLabel none="All warehouses" placeholder="All warehouses" value={location} onChange={setLocation} url={locationsUrl(s.branchId)} toOption={toPlace} /></div>}
    </>
  );
}

export interface Overview { products: number; units: number; low: number; expired: number; expiring: number; recalled: number }

const SHOW = [
  { value: '', label: 'In stock' },
  { value: 'low', label: 'Low or run out' },
  { value: 'expiring', label: 'Expiring in 30 days' },
  { value: 'expired', label: 'Expired' },
  { value: 'recalled', label: 'Recalled' },
  { value: 'all', label: 'Include empty' },
];

export function LevelsTab({ onBatch, onMovements, onChanged, overview, ...filters }: StockFilters & { onBatch: (id: string) => void; onMovements: (p: Option) => void; onChanged: () => void; overview?: Overview }) {
  const s = useSession();
  const { product, location, setProduct, setLocation } = filters;
  const [q, setQ] = useState('');
  const [show, setShow] = useState('');
  const [sort, setSort] = useState('product');
  const [limit, setLimit] = useState(20);
  const [panel, setPanel] = useState(false);
  const [open, setOpen] = useState<Row | null>(null);
  const [wrong, setWrong] = useState<Row | null>(null);
  const plain = usePlainStock(), mayAdjust = useCanAdjust();
  const flag = ['expired', 'expiring', 'recalled'].includes(show) ? show : '';
  // Low stock must include empty rows: a product that has run out is the lowest of all.
  const list = useList<Row>('/stock', { q, productId: product?.id ?? '', locationId: location?.id ?? '', lowStock: show === 'low' ? 'true' : '', includeEmpty: show === 'low' || show === 'all' ? 'true' : '', flag, sort }, limit);
  const tags = [
    ...(product ? [{ key: 'p', label: `Product: ${product.label}`, onRemove: () => setProduct(null) }] : []),
    ...(location ? [{ key: 'l', label: `Warehouse: ${location.label}`, onRemove: () => setLocation(null) }] : []),
  ];

  return (
    <>
      <Toolbar search={<SearchBox value={q} onChange={setQ} placeholder="Search product name or SKU" />}>
        <FilterButton count={tags.length} onClick={() => setPanel(true)} />
        <SortMenu value={sort} onChange={setSort} options={[{ value: 'product', label: 'Product A–Z' }, { value: 'available_asc', label: 'Least available' }, { value: 'available_desc', label: 'Most available' }, { value: 'expiry', label: 'Expiring first' }]} />
      </Toolbar>
      <QuickFilters
        value={show}
        onChange={setShow}
        items={SHOW.map((x) => ({
          ...x,
          count: !overview ? null : x.value === 'low' ? overview.low : x.value === 'expiring' ? overview.expiring : x.value === 'expired' ? overview.expired : x.value === 'recalled' ? overview.recalled : null,
          tone: x.value === 'low' || x.value === 'expiring' ? ('warn' as const) : x.value === 'expired' || x.value === 'recalled' ? ('bad' as const) : undefined,
        }))}
      />
      <ActiveFilters items={tags} onClear={() => { setProduct(null); setLocation(null); }} />
      {list.error && <div className="p-4"><Notice>{list.error}</Notice></div>}
      <DataTable
        rows={list.rows}
        loading={list.loading}
        rowKey={(r) => `${r.productId}|${r.locationId}|${r.batchId}`}
        onRowClick={setOpen}
        columns={[
          { key: 'product', header: 'Product', cell: (r) => <><span className="font-medium">{r.productName}</span><span className="block text-xs text-muted">{r.sku}</span></> },
          { key: 'location', header: 'Warehouse', cell: (r) => r.locationName },
          { key: 'batch', header: 'Batch', cell: (r) => (r.batchNumber ? <>{r.batchNumber}{r.expiresAt && <span className="block text-xs text-muted">Expires {day(r.expiresAt)}</span>}</> : '—') },
          { key: 'onHand', header: 'On hand', about: 'What is in the warehouse now, also what is already promised to an order.', align: 'right', cell: (r) => <span className="tabular-nums">{num(r.onHand)} {r.unitCode}</span> },
          { key: 'reserved', header: 'Reserved', about: 'Promised to orders or transfers, but not sent yet.', align: 'right', cell: (r) => <span className="tabular-nums">{num(r.reserved)}</span> },
          { key: 'available', header: 'Available', about: 'On hand less reserved: what you can still promise.', align: 'right', cell: (r) => <span className="font-medium tabular-nums">{num(r.available)}</span> },
          { key: 'flags', header: 'Status', cell: (r) => (r.recalled ? <Badge status="recalled">Recalled</Badge> : r.expired ? <Badge status="expired">Expired</Badge> : r.lowStock ? <Badge status="low">Low</Badge> : <Badge tone="ok">OK</Badge>) },
        ]}
        empty={
          q || product || location || show ? (
            <EmptyState title={show === 'low' ? 'Nothing is low' : 'No stock matches'}>{show === 'low' ? 'Only products with a reorder level are checked.' : 'Try another search, chip or filter.'}</EmptyState>
          ) : (
            <EmptyState art={<Model kind="parcel" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="No stock yet">{plain ? 'Press "Goods came in" when you buy or make something.' : 'Stock appears here once goods came in or opening stock is entered.'}</EmptyState>
          )
        }
      />
      <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={setLimit} />
      <FilterDrawer open={panel} onClose={() => setPanel(false)} eyebrow="Stock" values={{}} defaults={{}} onApply={() => {}}>
        {() => (
          <FilterSection title="Product and warehouse" hint="Changes apply straight away.">
            <div className="space-y-3 sm:col-span-2"><PlaceFilters {...filters} /></div>
          </FilterSection>
        )}
      </FilterDrawer>
      {wrong && <PutRight row={wrong} onClose={() => setWrong(null)} onDone={onChanged} />}
      {open && <ProductStock onWrong={plain && mayAdjust ? () => { setWrong(open); setOpen(null); } : undefined} key={open.productId} row={open} onClose={() => setOpen(null)} onBatch={(id) => { setOpen(null); onBatch(id); }} onMovements={() => { setOpen(null); onMovements({ id: open.productId, label: open.productName }); }} />}
    </>
  );
}

interface Summary {
  reorderLevel: number | null;
  onHand: number;
  reserved: number;
  available: number;
  locations: { locationId: string; locationName: string; onHand: number; reserved: number; available: number; lowStock: boolean }[];
}

function ProductStock({ row, onWrong, onClose, onBatch, onMovements }: { onWrong?: () => void; row: Row; onClose: () => void; onBatch: (id: string) => void; onMovements: () => void }) {
  const [sum, setSum] = useState<Summary>();
  const [error, setError] = useState('');
  useEffect(() => {
    api(`/stock/summary?productId=${row.productId}`).then(setSum, (e) => setError(e.message));
  }, [row.productId]);
  const amount = (n: number) => `${num(n)} ${row.unitCode}`;

  return (
    <Drawer open onClose={onClose} title={row.productName} footer={<>{row.batchId && <Button variant="secondary" onClick={() => onBatch(row.batchId!)}>Batch {row.batchNumber}</Button>}{onWrong && <Button variant="secondary" onClick={onWrong}>Put it right</Button>}<Button onClick={onMovements}>See movements</Button></>}>
      {error && <Notice>{error}</Notice>}
      {!sum && !error && <Skeleton className="h-32 w-full" />}
      {sum && (
        <>
          <Facts>
            <Fact label="On hand">{amount(sum.onHand)}</Fact>
            <Fact label="Available">{amount(sum.available)}</Fact>
            <Fact label="Reserved for orders and transfers">{amount(sum.reserved)}</Fact>
            <Fact label="Reorder level">{sum.reorderLevel == null ? 'Not set' : amount(sum.reorderLevel)}</Fact>
          </Facts>
          <section className="border-t border-line pt-4">
            <h3 className="mb-2 text-sm font-semibold text-fg">By warehouse</h3>
            <ul className="divide-y divide-line text-sm">
              {sum.locations.map((l) => (
                <li key={l.locationId} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0 text-fg">{l.locationName}{l.reserved > 0 && <span className="block text-xs text-muted">{amount(l.reserved)} reserved</span>}</span>
                  <span className="flex shrink-0 items-center gap-2 tabular-nums text-fg">{l.lowStock && <Badge status="low">Low</Badge>}{amount(l.onHand)}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </Drawer>
  );
}
