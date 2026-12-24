/** One production record's page. A record can't be edited; voiding takes its stock back out. */
'use client';
import { useEffect, useState } from 'react';
import { Badge, Button, Fact, Facts, FormDialog, Notice, Panel, RecordPage, Textarea, TextLink, useToast } from '@/components/ui';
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
  const locations = useRecords<{ id: string; name: string }>('/locations', s.can('locations.view') ? [r?.locationId, r?.materialsLocationId ?? undefined] : []);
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
        actions={r?.status === 'posted' && s.canAt('production.void', r.branchId) && <Button variant="ghost" onClick={() => setVoiding(true)}>Void</Button>}
      >
        {r && (
          <>
            {r.voidReason && <Notice tone="neutral" title="Voided">{r.voidReason}</Notice>}
            {r.materials.length > 0 && (
              <Panel title="Materials used" action={r.recipeId && r.recipeVersion && (s.can('recipes.view') ? <TextLink href={`/recipes/${r.recipeId}`}>Recipe, version {r.recipeVersion}</TextLink> : <span className="text-sm text-muted">Recipe, version {r.recipeVersion}</span>)}>
                <ul className="divide-y divide-line text-sm">
                  {r.materials.map((m) => (
                    <li key={m.productId} className="flex justify-between gap-4 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="font-medium text-fg">{m.name}</p>
                        {m.batches.some((b) => b.batchNumber) && <p className="text-xs text-muted">{m.batches.map((b) => `Batch ${b.batchNumber}: ${num(b.quantity)}`).join(', ')}</p>}
                        {m.reason && <p className="mt-1 text-fg">{m.reason}</p>}
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <p className="font-medium text-fg">{num(m.used)} {m.unitCode}</p>
                        <p className={`text-xs ${m.off ? 'text-warn' : 'text-muted'}`}>{m.used === m.expected ? 'As the recipe says' : `${num(Math.abs(Math.round((m.used - m.expected) * 1000) / 1000))} ${m.used > m.expected ? 'more' : 'less'} than the recipe`}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
            <Panel title="Details">
              <Facts>
                <Fact label="Product">{product?.name}</Fact>
                <Fact label="Quantity">{num(r.quantity)} {product?.unitCode}</Fact>
                <Fact label="Warehouse">{locations[r.locationId]?.name}</Fact>
                <Fact label="Materials from">{r.materialsLocationId && r.materialsLocationId !== r.locationId ? locations[r.materialsLocationId]?.name : null}</Fact>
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
      <p className="text-sm text-muted">Its stock is taken back out{r.materials.length > 0 && ', and its materials go back in'}. This can&apos;t be undone.</p>
      <Textarea label="Reason" required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
    </FormDialog>
  );
}
