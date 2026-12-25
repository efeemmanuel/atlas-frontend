/** Stock: what is where now, batches by expiry, and the ledger of every movement. */
'use client';
import { AlertTriangle, Boxes, CalendarClock, History, Package, PackagePlus } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ExportButton } from '@/components/exports/export-button';
import { BatchDrawer, BatchesTab } from '@/components/stock/batches';
import { LevelsTab, Overview } from '@/components/stock/levels';
import { startAt, useCanOpenStock, useCanWriteReceipts, usePlainStock } from '@/components/stock/pickers';
import { MovementsTab } from '@/components/stock/movements';
import { Button, Option, PageHeader, Panel, StatCard, StatStrip, Tabs, useSummary } from '@/components/ui';
import { num } from '@/lib/format';
import { useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';

type Tab = 'levels' | 'batches' | 'movements';

export default function StockPage() {
  const s = useSession();
  // Changing the branch starts afresh, so a location of the old branch never stays picked.
  // An alert opens this screen at its product (?product=) or batch (?batch=).
  const params = useSearchParams();
  const productId = params.get('product');
  const batchId = params.get('batch');
  const found = useRecords<{ id: string; name: string }>('/products', s.can('products.view') ? [productId] : []);
  const product = productId ? { id: productId, label: found[productId]?.name ?? 'Chosen product' } : null;
  return <Stock key={`${s.branchId} ${product?.id} ${product?.label} ${batchId}`} startProduct={product} startBatch={batchId} />;
}

function Stock({ startProduct, startBatch }: { startProduct: Option | null; startBatch: string | null }) {
  const [tab, setTab] = useState<Tab>(startBatch ? 'batches' : 'levels');
  const [product, setProduct] = useState<Option | null>(startProduct); // kept between tabs
  const [location, setLocation] = useState<Option | null>(null);
  const [batchId, setBatchId] = useState<string | null>(startBatch);
  const [version, setVersion] = useState(0);
  const filters = { product, setProduct, location, setLocation };
  const s = useSession();
  const router = useRouter();
  const canOpen = useCanOpenStock();
  const canReceive = useCanWriteReceipts();
  const plain = usePlainStock();
  const overview = useSummary<Overview>('/stock/overview', '', `${s.branchId}${version}`);

  return (
    <div>
      <PageHeader title="Stock levels" subtitle={location ? `Stock at ${location.label}` : 'Every warehouse you can see. Pick one to narrow it down.'} actions={<><ExportButton list="stock" filters={{ productId: product?.id, locationId: location?.id }} />{canOpen && !(plain && overview?.products) && <Button variant="secondary" onClick={() => router.push(`/stock-adjustments/opening${startAt(location)}`)}>Opening stock</Button>}{plain && canReceive && <Button icon={<PackagePlus className="h-4 w-4" />} onClick={() => router.push(`/stock/came-in${startAt(location)}`)}>Goods came in</Button>}</>} />
      <StatStrip>
        <StatCard label="Products in stock" value={overview ? overview.products : '—'} hint="Across your warehouses" icon={<Package />} />
        <StatCard label="Units on hand" about="Everything in the warehouses, also what is already reserved for orders." value={overview ? num(overview.units) : '—'} hint="All products together" icon={<Boxes />} />
        <StatCard label="Low or run out" about="Products at or under their reorder level. A product without a reorder level never shows here." value={overview ? overview.low : '—'} hint="At or under reorder level" icon={<AlertTriangle />} tone={overview?.low ? 'warn' : undefined} />
        <StatCard label="Expiring in 30 days" value={overview ? overview.expiring : '—'} hint={overview ? `${overview.expired} already expired` : undefined} icon={<CalendarClock />} tone={overview?.expired ? 'bad' : overview?.expiring ? 'warn' : undefined} />
      </StatStrip>
      <Panel pad={false}>
        <div className="px-4 pt-2">
          <Tabs value={tab} onChange={setTab} items={[{ value: 'levels', label: 'Levels', icon: <Boxes /> }, { value: 'batches', label: 'Batches', icon: <CalendarClock /> }, { value: 'movements', label: 'Movements', icon: <History /> }]} />
        </div>
        {tab === 'levels' && <LevelsTab key={version} overview={overview} {...filters} onBatch={setBatchId} onChanged={() => setVersion((v) => v + 1)} onMovements={(p) => { setProduct(p); setTab('movements'); }} />}
        {tab === 'batches' && <BatchesTab key={version} product={product} setProduct={setProduct} onBatch={setBatchId} />}
        {tab === 'movements' && <MovementsTab {...filters} />}
      </Panel>
      {batchId && <BatchDrawer id={batchId} onClose={() => setBatchId(null)} onRecalled={() => setVersion((v) => v + 1)} />}
    </div>
  );
}
