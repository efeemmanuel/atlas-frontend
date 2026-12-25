/** Goods receipts: stock coming in. A draft changes nothing; posting it adds the stock; voiding takes it back out. */
'use client';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ExportButton } from '@/components/exports/export-button';
import { Receipt } from '@/components/stock/receipt-types';
import { locationsUrl, startAt, suppliersUrl, toPlace, useCanWriteReceipts } from '@/components/stock/pickers';
import { Model } from '@/components/three/lazy';
import { Badge, Button, DataTable, EmptyState, Notice, Option, PageHeader, Pager, Panel, SearchSelect, Tabs } from '@/components/ui';
import { day, words } from '@/lib/format';
import { useList, useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';

type Named = { id: string; name: string };

export default function GoodsReceiptsPage() {
  const s = useSession();
  return <GoodsReceipts key={s.branchId} />; // a new branch starts with clear filters
}

function GoodsReceipts() {
  const s = useSession();
  const router = useRouter();
  const [status, setStatus] = useState('');
  const [location, setLocation] = useState<Option | null>(null);
  const [supplier, setSupplier] = useState<Option | null>(null);
  const filters = { status, locationId: location?.id ?? '', supplierPartnerId: supplier?.id ?? '' };
  const list = useList<Receipt>('/goods-receipts', filters);
  const seesLocations = s.can('locations.view');
  const seesSuppliers = s.moduleOn('suppliers') && s.can('partners.view');
  const locations = useRecords<Named>('/locations', seesLocations ? (list.rows ?? []).map((r) => r.locationId) : []);
  const suppliers = useRecords<Named>('/partners', seesSuppliers ? (list.rows ?? []).map((r) => r.supplierPartnerId) : []);

  const canWrite = useCanWriteReceipts();

  return (
    <div>
      <PageHeader title="Goods receipts" subtitle="Stock coming in, newest first" actions={<><ExportButton list="goods-receipts" filters={filters} count={list.total} />{canWrite && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push(`/goods-receipts/new${startAt(location)}`)}>Receive goods</Button>}</>} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <div className="px-4 pt-2"><Tabs value={status} onChange={setStatus} items={[{ value: '', label: 'All' }, ...['draft', 'posted', 'voided'].map((k) => ({ value: k, label: words(k) }))]} /></div>
        {(seesLocations || seesSuppliers) && (
          <div className="flex flex-wrap gap-3 border-b border-line p-4">
            {seesLocations && <div className="min-w-52 flex-1 sm:max-w-72"><SearchSelect label="Warehouse" hideLabel none="All warehouses" placeholder="All warehouses" value={location} onChange={setLocation} url={locationsUrl(s.branchId)} toOption={toPlace} /></div>}
            {seesSuppliers && <div className="min-w-52 flex-1 sm:max-w-72"><SearchSelect label="Supplier" hideLabel none="All suppliers" placeholder="All suppliers" value={supplier} onChange={setSupplier} url={suppliersUrl} toOption={toPlace} /></div>}
          </div>
        )}
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(r) => r.id}
          rowHref={(r) => `/goods-receipts/${r.id}`}
          columns={[
            { key: 'number', header: 'Receipt', cell: (r) => <><span className="font-medium">{r.number}</span>{r.reference && <span className="block text-xs text-muted">{r.reference}</span>}</> },
            ...(seesLocations ? [{ key: 'location', header: 'Warehouse', cell: (r: Receipt) => locations[r.locationId]?.name ?? '—' }] : []),
            ...(seesSuppliers ? [{ key: 'supplier', header: 'Supplier', cell: (r: Receipt) => (r.supplierPartnerId && suppliers[r.supplierPartnerId]?.name) || '—' }] : []),
            { key: 'date', header: 'Received', className: 'whitespace-nowrap', cell: (r) => day(r.receivedAt) },
            { key: 'status', header: 'Status', cell: (r) => <Badge status={r.status}>{words(r.status)}</Badge> },
          ]}
          empty={
            status || location || supplier ? (
              <EmptyState title="No receipts match">Try other filters.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="truck" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="No goods received yet">{canWrite ? 'Record a delivery to bring stock in.' : 'Receipts appear here once someone records a delivery.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
    </div>
  );
}
