/** One adjustment in a Drawer (view only: a mistake is corrected with another adjustment). */
'use client';
import { useEffect, useState } from 'react';
import { Button, Drawer, Fact, Facts, Notice, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { num, signed, when } from '@/lib/format';
import { useList, useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Adjustment, FullAdjustment, TYPES } from './adjustment-types';

export function AdjustmentDetail({ adjustment: a, reason, location, onClose }: { adjustment: Adjustment; reason?: string; location?: string; onClose: () => void }) {
  const s = useSession();
  const [full, setFull] = useState<FullAdjustment>();
  const [error, setError] = useState('');
  useEffect(() => {
    api(`/stock-adjustments/${a.id}`).then(setFull, (e) => setError(e.message));
  }, [a.id]);
  const products = useRecords<{ id: string; name: string; unitCode: string }>('/products', s.can('products.view') ? (full?.lines ?? []).map((l) => l.productId) : []);
  // Lines carry only a batch ID; the location's stock rows know the numbers.
  const stock = useList<{ batchId: string | null; batchNumber: string | null }>('/stock', { locationId: a.locationId, includeEmpty: 'true' }, 200);
  const batchOf = (id: string) => stock.rows?.find((r) => r.batchId === id)?.batchNumber;

  return (
    <Drawer open onClose={onClose} title={a.number} footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      {error && <Notice>{error}</Notice>}
      <Facts>
        <Fact label="Type">{TYPES[a.type]}</Fact>
        <Fact label="When">{when(a.createdAt, s.branding.timezone)}</Fact>
        <Fact label="Warehouse">{location ?? '—'}</Fact>
        <Fact label="Reason">{reason ?? '—'}</Fact>
        {a.note && <Fact label="Note">{a.note}</Fact>}
      </Facts>
      <section className="border-t border-line pt-4">
        <h3 className="mb-2 text-sm font-semibold text-fg">Products</h3>
        {!full && !error && <Skeleton className="h-16 w-full" />}
        <ul className="divide-y divide-line text-sm">
          {full?.lines.map((l, i) => (
            <li key={l.id} className="flex justify-between gap-3 py-3">
              <span className="min-w-0 text-fg">
                {products[l.productId]?.name ?? `Line ${i + 1}`}
                <span className="block text-xs text-muted">{[l.batchId && batchOf(l.batchId) && `Batch ${batchOf(l.batchId)}`, l.countedQuantity != null && `counted ${num(l.countedQuantity)}`].filter(Boolean).join(' · ')}</span>
              </span>
              <span className={`shrink-0 font-medium tabular-nums ${l.quantityChange < 0 ? 'text-bad' : l.quantityChange > 0 ? 'text-ok' : 'text-muted'}`}>{l.quantityChange === 0 ? 'No change' : `${signed(l.quantityChange)} ${products[l.productId]?.unitCode ?? ''}`}</span>
            </li>
          ))}
        </ul>
      </section>
    </Drawer>
  );
}
