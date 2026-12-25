/** Batches, earliest expiry first. A batch opens its full history, and can be recalled there. */
'use client';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, DataTable, Dialog, Drawer, EmptyState, Fact, Facts, Notice, Option, Pager, SearchSelect, Select, Skeleton, Textarea, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, daysBack, num, signed, when, words } from '@/lib/format';
import { useList, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { productsUrl, toProduct } from './pickers';

interface Batch {
  id: string;
  productName: string;
  sku: string;
  unitCode: string;
  batchNumber: string;
  manufacturedAt: string | null;
  expiresAt: string | null;
  status: 'active' | 'recalled';
  expired: boolean;
  onHand: number;
}

function BatchBadge({ b }: { b: { status: string; expired: boolean } }) {
  return b.status === 'recalled' ? <Badge status="recalled">Recalled</Badge> : b.expired ? <Badge status="expired">Expired</Badge> : <Badge status="active">Active</Badge>;
}

export function BatchesTab({ product, setProduct, onBatch }: { product: Option | null; setProduct: (p: Option | null) => void; onBatch: (id: string) => void }) {
  const s = useSession();
  const [within, setWithin] = useState(''); // days from today; -1 = already expired
  const list = useList<Batch>('/batches', { productId: product?.id ?? '', expiringBefore: within && daysBack(-Number(within)) });
  return (
    <>
      <div className="flex flex-wrap gap-3 border-b border-line p-4">
        {s.can('products.view') && <div className="min-w-52 flex-1 sm:max-w-72"><SearchSelect label="Product" hideLabel none="All products" placeholder="All products" value={product} onChange={setProduct} url={productsUrl} toOption={toProduct} /></div>}
        <div className="w-52">
          <Select aria-label="Expiry" value={within} onChange={(e) => setWithin(e.target.value)}>
            <option value="">Any expiry</option>
            <option value="-1">Already expired</option>
            <option value="30">Expired or within 30 days</option>
            <option value="90">Expired or within 90 days</option>
          </Select>
        </div>
      </div>
      {list.error && <div className="p-4"><Notice>{list.error}</Notice></div>}
      <DataTable
        rows={list.rows}
        loading={list.loading}
        rowKey={(b) => b.id}
        onRowClick={(b) => onBatch(b.id)}
        columns={[
          { key: 'batch', header: 'Batch', cell: (b) => <span className="font-medium">{b.batchNumber}</span> },
          { key: 'product', header: 'Product', cell: (b) => <>{b.productName}<span className="block text-xs text-muted">{b.sku}</span></> },
          { key: 'made', header: 'Made on', className: 'whitespace-nowrap', cell: (b) => (b.manufacturedAt ? day(b.manufacturedAt) : '—') },
          { key: 'expires', header: 'Expires on', className: 'whitespace-nowrap', cell: (b) => (b.expiresAt ? day(b.expiresAt) : '—') },
          { key: 'onHand', header: 'On hand', align: 'right', cell: (b) => `${num(b.onHand)} ${b.unitCode}` },
          { key: 'status', header: 'Status', cell: (b) => <BatchBadge b={b} /> },
        ]}
        empty={<EmptyState title={product || within ? 'No batches match' : 'No batches yet'}>{product || within ? 'Try another product or expiry.' : 'Batches appear when batch-tracked products are received.'}</EmptyState>}
      />
      <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
    </>
  );
}

interface Trace {
  batch: { batchNumber: string; manufacturedAt: string | null; expiresAt: string | null; status: string; expired: boolean; recallReason: string | null };
  product: { name: string; unitCode: string };
  steps: { occurredAt: string; type: string; quantity: number; locationName: string; reasonCode: string | null }[];
}

export function BatchDrawer({ id, onClose, onRecalled }: { id: string; onClose: () => void; onRecalled: () => void }) {
  const s = useSession();
  const toast = useToast();
  const [t, setTrace] = useState<Trace>();
  const [loadError, setLoadError] = useState('');
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const { busy, error, setError, run } = useSave();
  const load = useCallback(() => api(`/batches/${id}/trace`).then(setTrace, (e) => setLoadError(e.message)), [id]);
  useEffect(() => {
    load();
  }, [load]);

  const recall = () =>
    run(async () => {
      await api(`/batches/${id}/recall`, { method: 'POST', body: { reason } });
      toast(`Batch ${t!.batch.batchNumber} recalled.`);
      setAsking(false);
      load();
      onRecalled();
    });

  return (
    <>
      <Drawer
        open
        onClose={onClose}
        title={t ? `Batch ${t.batch.batchNumber}` : 'Batch'}
        footer={
          <>
            {t?.batch.status === 'active' && s.canEverywhere('inventory.recall') && <div className="mr-auto"><Button variant="ghost" onClick={() => { setError(''); setReason(''); setAsking(true); }}>Recall batch</Button></div>}
            <Button variant="secondary" onClick={onClose}>Close</Button>
          </>
        }
      >
        {loadError && <Notice>{loadError}</Notice>}
        {!t && !loadError && <Skeleton className="h-32 w-full" />}
        {t && (
          <>
            {t.batch.recallReason && <Notice title="Recalled">{t.batch.recallReason}</Notice>}
            <Facts>
              <Fact label="Product">{t.product.name}</Fact>
              <Fact label="Status"><BatchBadge b={t.batch} /></Fact>
              <Fact label="Made on">{t.batch.manufacturedAt ? day(t.batch.manufacturedAt) : '—'}</Fact>
              <Fact label="Expires on">{t.batch.expiresAt ? day(t.batch.expiresAt) : '—'}</Fact>
            </Facts>
            {s.can('chain.view') && <TextLink href={`/goods-matching/batches/${id}`}>See its whole journey and what is missing</TextLink>}
            <section className="border-t border-line pt-4">
              <h3 className="mb-2 text-sm font-semibold text-fg">Every movement</h3>
              <ol className="divide-y divide-line text-sm">
                {t.steps.map((m, i) => (
                  <li key={i} className="flex justify-between gap-3 py-3">
                    <span className="min-w-0 text-fg">{words(m.type)} · {m.locationName}<span className="block text-xs text-muted">{when(m.occurredAt, s.branding.timezone)}{m.reasonCode && ` · ${m.reasonCode}`}</span></span>
                    <span className={`shrink-0 font-medium tabular-nums ${m.quantity < 0 ? 'text-bad' : 'text-ok'}`}>{signed(m.quantity)} {t.product.unitCode}</span>
                  </li>
                ))}
              </ol>
              {!t.steps.length && <p className="text-sm text-muted">Nothing has moved yet.</p>}
            </section>
          </>
        )}
      </Drawer>
      <Dialog open={asking} onClose={() => setAsking(false)} title={`Recall batch ${t?.batch.batchNumber}?`} footer={<><Button variant="secondary" onClick={() => setAsking(false)}>Cancel</Button><Button variant="danger" busy={busy} disabled={!reason.trim()} onClick={recall}>Recall batch</Button></>}>
        {error && <Notice>{error}</Notice>}
        <p className="text-sm text-muted">It can no longer be received, reserved or shipped at any branch. This can&apos;t be undone.</p>
        <Textarea label="Reason" required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Dialog>
    </>
  );
}
