/** Production: finished goods going into stock, newest first. */
'use client';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Production, useCanRecordProduction } from '@/components/production/types';
import { locationsUrl, productsUrl, startAt, toPlace, toProduct } from '@/components/stock/pickers';
import { Model } from '@/components/three/lazy';
import { Badge, Button, DataTable, EmptyState, Notice, Option, PageHeader, Pager, Panel, SearchSelect, Tabs } from '@/components/ui';
import { day, num, words } from '@/lib/format';
import { useList, useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';

export default function ProductionPage() {
  const s = useSession();
  return <ProductionList key={s.branchId} />; // a new branch starts with clear filters
}

function ProductionList() {
  const s = useSession();
  const router = useRouter();
  const [status, setStatus] = useState('');
  const [location, setLocation] = useState<Option | null>(null);
  const [product, setProduct] = useState<Option | null>(null);
  const list = useList<Production>('/production-receipts', { status, locationId: location?.id ?? '', productId: product?.id ?? '' });
  const seesLocations = s.can('locations.view');
  const seesProducts = s.can('products.view');
  const locations = useRecords<{ id: string; name: string }>('/locations', seesLocations ? (list.rows ?? []).map((r) => r.locationId) : []);
  const products = useRecords<{ id: string; name: string; unitCode: string }>('/products', seesProducts ? (list.rows ?? []).map((r) => r.productId) : []);
  const canRecord = useCanRecordProduction();

  return (
    <div>
      <PageHeader title="Production" subtitle="Finished goods going into stock" actions={canRecord && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push(`/production/new${startAt(location)}`)}>Record production</Button>} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <div className="px-4 pt-2"><Tabs value={status} onChange={setStatus} items={[{ value: '', label: 'All' }, { value: 'posted', label: 'Posted' }, { value: 'voided', label: 'Voided' }]} /></div>
        {(seesLocations || seesProducts) && (
          <div className="flex flex-wrap gap-3 border-b border-line p-4">
            {seesProducts && <div className="min-w-52 flex-1 sm:max-w-72"><SearchSelect label="Product" hideLabel none="All products" placeholder="Search name, SKU or barcode" value={product} onChange={setProduct} url={productsUrl} toOption={toProduct} /></div>}
            {seesLocations && <div className="min-w-52 flex-1 sm:max-w-72"><SearchSelect label="Warehouse" hideLabel none="All warehouses" placeholder="Search warehouses" value={location} onChange={setLocation} url={locationsUrl(s.branchId)} toOption={toPlace} /></div>}
          </div>
        )}
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(r) => r.id}
          rowHref={(r) => `/production/${r.id}`}
          columns={[
            { key: 'number', header: 'Record', cell: (r) => <><span className="font-medium">{r.number}</span><span className="block whitespace-nowrap text-xs text-muted">{day(r.producedAt)}</span></> },
            { key: 'product', header: 'Product', cell: (r) => <>{products[r.productId]?.name ?? '—'}{r.batchNumber && <span className="block text-xs text-muted">Batch {r.batchNumber}</span>}</> },
            ...(seesLocations ? [{ key: 'location', header: 'Warehouse', cell: (r: Production) => locations[r.locationId]?.name ?? '—' }] : []),
            { key: 'quantity', header: 'Quantity', align: 'right' as const, cell: (r) => <span className="whitespace-nowrap">{num(r.quantity)} {products[r.productId]?.unitCode}</span> },
            { key: 'status', header: 'Status', cell: (r) => <Badge status={r.status}>{words(r.status)}</Badge> },
          ]}
          empty={
            status || location || product ? (
              <EmptyState title="No production records match">Try other filters.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="parcel" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="No production yet">{canRecord ? 'Record what was made to bring it into stock.' : 'Records appear here once someone records what was made.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
    </div>
  );
}
