/** Stock: what is where now, batches by expiry, and the ledger of every movement. */
'use client';
import { Boxes, CalendarClock, History } from 'lucide-react';
import { useState } from 'react';
import { BatchDrawer, BatchesTab } from '@/components/stock/batches';
import { LevelsTab } from '@/components/stock/levels';
import { MovementsTab } from '@/components/stock/movements';
import { Option, PageHeader, Panel, Tabs } from '@/components/ui';
import { useSession } from '@/lib/session';

type Tab = 'levels' | 'batches' | 'movements';

export default function StockPage() {
  const s = useSession();
  // Changing the branch starts afresh, so a location of the old branch never stays picked.
  return <Stock key={s.branchId} />;
}

function Stock() {
  const [tab, setTab] = useState<Tab>('levels');
  const [product, setProduct] = useState<Option | null>(null); // kept between tabs
  const [location, setLocation] = useState<Option | null>(null);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const filters = { product, setProduct, location, setLocation };

  return (
    <div>
      <PageHeader title="Stock levels" subtitle={location ? `Stock at ${location.label}` : 'Every location you can see. Pick one to narrow it down.'} />
      <Panel pad={false}>
        <div className="px-4 pt-2">
          <Tabs value={tab} onChange={setTab} items={[{ value: 'levels', label: 'Levels', icon: <Boxes /> }, { value: 'batches', label: 'Batches', icon: <CalendarClock /> }, { value: 'movements', label: 'Movements', icon: <History /> }]} />
        </div>
        {tab === 'levels' && <LevelsTab key={version} {...filters} onBatch={setBatchId} onMovements={(p) => { setProduct(p); setTab('movements'); }} />}
        {tab === 'batches' && <BatchesTab key={version} product={product} setProduct={setProduct} onBatch={setBatchId} />}
        {tab === 'movements' && <MovementsTab {...filters} />}
      </Panel>
      {batchId && <BatchDrawer id={batchId} onClose={() => setBatchId(null)} onRecalled={() => setVersion((v) => v + 1)} />}
    </div>
  );
}
