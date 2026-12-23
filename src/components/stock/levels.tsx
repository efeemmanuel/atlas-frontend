/** What is in stock now, per product, location and batch. A row opens the product's totals per location. */
'use client';
import { useEffect, useState } from 'react';
import { Model } from '@/components/three/lazy';
import { Badge, Button, DataTable, Drawer, EmptyState, Fact, Facts, Notice, Option, Pager, SearchSelect, Select, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { day, num } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';
import { locationsUrl, productsUrl, toPlace, toProduct } from './pickers';

interface Row {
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
      {s.can('products.view') && <div className="min-w-52 flex-1"><SearchSelect label="Product" hideLabel none="All products" placeholder="All products" value={product} onChange={setProduct} url={productsUrl} toOption={toProduct} /></div>}
      {s.can('locations.view') && <div className="min-w-52 flex-1"><SearchSelect label="Location" hideLabel none="All locations" placeholder="All locations" value={location} onChange={setLocation} url={locationsUrl(s.branchId)} toOption={toPlace} /></div>}
    </>
  );
}

export function LevelsTab({ onBatch, onMovements, ...filters }: StockFilters & { onBatch: (id: string) => void; onMovements: (p: Option) => void }) {
  const s = useSession();
  const { product, location } = filters;
  const [show, setShow] = useState('');
  const [open, setOpen] = useState<Row | null>(null);
  // Low stock must include empty rows: a product that has run out is the lowest of all.
  const list = useList<Row>('/stock', { productId: product?.id ?? '', locationId: location?.id ?? '', lowStock: show === 'low' ? 'true' : '', includeEmpty: show ? 'true' : '' });

  return (
    <>
      <div className="flex flex-wrap gap-3 border-b border-line p-4">
        <PlaceFilters {...filters} />
        <div className="w-44">
          <Select aria-label="Show" value={show} onChange={(e) => setShow(e.target.value)}>
            <option value="">In stock</option>
            <option value="low">Low or run out</option>
            <option value="all">Include empty</option>
          </Select>
        </div>
      </div>
      {list.error && <div className="p-4"><Notice>{list.error}</Notice></div>}
      <DataTable
        rows={list.rows}
        loading={list.loading}
        rowKey={(r) => `${r.productId}|${r.locationId}|${r.batchId}`}
        onRowClick={setOpen}
        columns={[
          { key: 'product', header: 'Product', cell: (r) => <><span className="font-medium">{r.productName}</span><span className="block text-xs text-muted">{r.sku}</span></> },
          { key: 'location', header: 'Location', cell: (r) => r.locationName },
          { key: 'batch', header: 'Batch', cell: (r) => (r.batchNumber ? <>{r.batchNumber}{r.expiresAt && <span className="block text-xs text-muted">Expires {day(r.expiresAt)}</span>}</> : '—') },
          { key: 'onHand', header: 'On hand', align: 'right', cell: (r) => `${num(r.onHand)} ${r.unitCode}` },
          { key: 'reserved', header: 'Reserved', align: 'right', cell: (r) => num(r.reserved) },
          { key: 'available', header: 'Available', align: 'right', cell: (r) => <span className="font-medium">{num(r.available)}</span> },
          { key: 'flags', header: 'Status', cell: (r) => (r.recalled ? <Badge status="recalled">Recalled</Badge> : r.expired ? <Badge status="expired">Expired</Badge> : r.lowStock ? <Badge status="low">Low</Badge> : <Badge tone="ok">OK</Badge>) },
        ]}
        empty={
          product || location || show ? (
            <EmptyState title={show === 'low' ? 'Nothing is low' : 'No stock matches'}>{show === 'low' ? 'Only products with a reorder level are checked.' : 'Try another product or location.'}</EmptyState>
          ) : (
            <EmptyState art={<Model kind="parcel" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="No stock yet">Stock appears here once a goods receipt is posted or opening stock is entered.</EmptyState>
          )
        }
      />
      <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      {open && <ProductStock key={open.productId} row={open} onClose={() => setOpen(null)} onBatch={(id) => { setOpen(null); onBatch(id); }} onMovements={() => { setOpen(null); onMovements({ id: open.productId, label: open.productName }); }} />}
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

function ProductStock({ row, onClose, onBatch, onMovements }: { row: Row; onClose: () => void; onBatch: (id: string) => void; onMovements: () => void }) {
  const [sum, setSum] = useState<Summary>();
  const [error, setError] = useState('');
  useEffect(() => {
    api(`/stock/summary?productId=${row.productId}`).then(setSum, (e) => setError(e.message));
  }, [row.productId]);
  const amount = (n: number) => `${num(n)} ${row.unitCode}`;

  return (
    <Drawer open onClose={onClose} title={row.productName} footer={<>{row.batchId && <Button variant="secondary" onClick={() => onBatch(row.batchId!)}>Batch {row.batchNumber}</Button>}<Button onClick={onMovements}>See movements</Button></>}>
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
            <h3 className="mb-2 text-sm font-semibold text-fg">By location</h3>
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
