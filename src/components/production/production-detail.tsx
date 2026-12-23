/** One production record's page. A record can't be edited; voiding takes its stock back out. */
'use client';
import { useEffect, useState } from 'react';
import { Badge, Button, Fact, Facts, FormDialog, Notice, Panel, RecordPage, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, num, when, words } from '@/lib/format';
import { useRecords, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Production } from './types';

export function ProductionDetail({ id }: { id: string }) {
  const s = useSession();
  const [r, setRecord] = useState<Production>();
  const [loadError, setLoadError] = useState('');
  const [voiding, setVoiding] = useState(false);
  useEffect(() => {
    api(`/production-receipts/${id}`).then(setRecord, (e) => setLoadError(e.message));
  }, [id]);
  const products = useRecords<{ id: string; name: string; unitCode: string }>('/products', s.can('products.view') ? [r?.productId] : []);
  const locations = useRecords<{ id: string; name: string }>('/locations', s.can('locations.view') ? [r?.locationId] : []);
  const product = r && products[r.productId];

  return (
    <>
      <RecordPage
        back={{ href: '/production', label: 'Production' }}
        title={r?.number ?? 'Production'}
        badge={r && <Badge status={r.status}>{words(r.status)}</Badge>}
        subtitle={r && product && `${num(r.quantity)} ${product.unitCode} of ${product.name}`}
        error={loadError}
        loading={!r}
        actions={r?.status === 'posted' && s.canAt('production.record', r.branchId) && <Button variant="ghost" onClick={() => setVoiding(true)}>Void</Button>}
      >
        {r && (
          <>
            {r.voidReason && <Notice tone="neutral" title="Voided">{r.voidReason}</Notice>}
            <Panel title="Details">
              <Facts>
                <Fact label="Product">{product?.name}</Fact>
                <Fact label="Quantity">{num(r.quantity)} {product?.unitCode}</Fact>
                <Fact label="Location">{locations[r.locationId]?.name}</Fact>
                <Fact label="Produced on">{day(r.producedAt)}</Fact>
                <Fact label="Batch">{r.batchNumber}</Fact>
                <Fact label="Made on">{r.manufacturedAt && day(r.manufacturedAt)}</Fact>
                <Fact label="Expires on">{r.expiresAt && day(r.expiresAt)}</Fact>
                <Fact label="Shift">{r.shift}</Fact>
                <Fact label="Production line">{r.productionLine}</Fact>
                <Fact label="Recorded">{when(r.createdAt, s.branding.timezone)}</Fact>
                <Fact label="Note">{r.note}</Fact>
              </Facts>
            </Panel>
          </>
        )}
      </RecordPage>
      {r && voiding && <VoidDialog record={r} onClose={() => setVoiding(false)} onDone={(next) => { setRecord(next); setVoiding(false); }} />}
    </>
  );
}

function VoidDialog({ record: r, onClose, onDone }: { record: Production; onClose: () => void; onDone: (r: Production) => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [reason, setReason] = useState('');
  const save = () =>
    run(async () => {
      const next = await api<Production>(`/production-receipts/${r.id}/void`, { method: 'POST', body: { reason } });
      toast(`${r.number} voided.`);
      onDone(next);
    });
  return (
    <FormDialog title={`Void ${r.number}?`} submitLabel="Void record" danger onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <p className="text-sm text-muted">Its stock is taken back out. This can&apos;t be undone.</p>
      <Textarea label="Reason" required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
    </FormDialog>
  );
}
