/** One goods receipt in a Drawer. Drafts can be edited and posted; anything not voided can be voided. */
'use client';
import { useEffect, useState } from 'react';
import { Badge, Button, Confirm, Dialog, Drawer, Fact, Facts, Notice, Option, Skeleton, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, num, words } from '@/lib/format';
import { text, useRecords, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { ProductOption, toProduct } from './pickers';
import { FullReceipt } from './receipt-types';

type Named = { id: string; name: string };

export function ReceiptDetail({ id, canWrite, onClose, onChanged, onEdit }: { id: string; canWrite: boolean; onClose: () => void; onChanged: () => void; onEdit: (e: { receipt: FullReceipt; products: Record<string, ProductOption>; location: Option; supplier: Option | null }) => void }) {
  const s = useSession();
  const toast = useToast();
  const [r, setReceipt] = useState<FullReceipt>();
  const [loadError, setLoadError] = useState('');
  const [asking, setAsking] = useState<'post' | 'void' | null>(null);
  const [reason, setReason] = useState('');
  const { busy, error, setError, run } = useSave();
  useEffect(() => {
    api(`/goods-receipts/${id}`).then(setReceipt, (e) => setLoadError(e.message));
  }, [id]);

  const seesSuppliers = s.moduleOn('suppliers') && s.can('partners.view');
  const products = useRecords<Named & { unitCode: string }>('/products', s.can('products.view') ? (r?.lines ?? []).map((l) => l.productId) : []);
  const locations = useRecords<Named>('/locations', s.can('locations.view') ? [r?.locationId] : []);
  const suppliers = useRecords<Named>('/partners', seesSuppliers ? [r?.supplierPartnerId] : []);
  // Editing starts once every name is loaded, so the form can show them.
  const ready = !!r && r.locationId in locations && r.lines.every((l) => products[l.productId]) && (!r.supplierPartnerId || !seesSuppliers || r.supplierPartnerId in suppliers);

  const edit = () =>
    onEdit({
      receipt: r!,
      products: Object.fromEntries(r!.lines.map((l) => [l.productId, toProduct(products[l.productId])])),
      location: { id: r!.locationId, label: locations[r!.locationId]?.name ?? 'Current location' },
      supplier: r!.supplierPartnerId ? { id: r!.supplierPartnerId, label: suppliers[r!.supplierPartnerId]?.name ?? 'Current supplier' } : null,
    });
  const change = (action: 'post' | 'void') =>
    run(async () => {
      setReceipt(await api(`/goods-receipts/${id}/${action}`, { method: 'POST', body: action === 'void' ? { reason: text(reason) } : undefined }));
      toast(action === 'post' ? `${r!.number} posted. The stock is in.` : `${r!.number} voided.`);
      setAsking(null);
      onChanged();
    });
  const ask = (what: 'post' | 'void') => {
    setError('');
    setReason('');
    setAsking(what);
  };
  const may = s.can('inventory.receive');

  return (
    <>
      <Drawer
        open
        onClose={onClose}
        title={r?.number ?? 'Goods receipt'}
        footer={
          <>
            {may && r && r.status !== 'voided' && <div className="mr-auto"><Button variant="ghost" onClick={() => ask('void')}>Void</Button></div>}
            <Button variant="secondary" onClick={onClose}>Close</Button>
            {canWrite && r?.status === 'draft' && <Button variant="secondary" disabled={!ready} onClick={edit}>Edit</Button>}
            {may && r?.status === 'draft' && <Button onClick={() => ask('post')}>Post receipt</Button>}
          </>
        }
      >
        {loadError && <Notice>{loadError}</Notice>}
        {!r && !loadError && <Skeleton className="h-32 w-full" />}
        {r && (
          <>
            <div><Badge status={r.status}>{words(r.status)}</Badge></div>
            {r.status === 'draft' && <Notice tone="info">Nothing is in stock yet. Post the receipt to add it.</Notice>}
            {r.voidReason && <Notice tone="neutral" title="Voided">{r.voidReason}</Notice>}
            <Facts>
              <Fact label="Location">{locations[r.locationId]?.name ?? '—'}</Fact>
              <Fact label="Received">{day(r.receivedAt)}</Fact>
              {seesSuppliers && <Fact label="Supplier">{(r.supplierPartnerId && suppliers[r.supplierPartnerId]?.name) || '—'}</Fact>}
              <Fact label="Reference">{r.reference ?? '—'}</Fact>
              {r.note && <Fact label="Note">{r.note}</Fact>}
            </Facts>
            <section className="border-t border-line pt-4">
              <h3 className="mb-2 text-sm font-semibold text-fg">Products</h3>
              <ul className="divide-y divide-line text-sm">
                {r.lines.map((l) => (
                  <li key={l.id} className="flex justify-between gap-3 py-3">
                    <span className="min-w-0 text-fg">
                      {products[l.productId]?.name ?? `Line ${l.lineNumber}`}
                      {l.batchNumber && <span className="block text-xs text-muted">Batch {l.batchNumber}{l.expiresAt && ` · expires ${day(l.expiresAt)}`}</span>}
                    </span>
                    <span className="shrink-0 tabular-nums text-fg">{num(l.quantity)} {products[l.productId]?.unitCode}</span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </Drawer>
      <Confirm open={asking === 'post'} onClose={() => setAsking(null)} onConfirm={() => change('post')} title={`Post ${r?.number}?`} confirmLabel="Post receipt" busy={busy}>
        <p>This adds the stock at {(r && locations[r.locationId]?.name) ?? 'the location'}. The receipt can&apos;t be edited afterwards.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
      <Dialog open={asking === 'void'} onClose={() => setAsking(null)} title={`Void ${r?.number}?`} footer={<><Button variant="secondary" onClick={() => setAsking(null)}>Keep receipt</Button><Button variant="danger" busy={busy} onClick={() => change('void')}>Void receipt</Button></>}>
        {error && <Notice>{error}</Notice>}
        <p className="text-sm text-muted">{r?.status === 'posted' ? "Its stock is taken back out. This can't be undone." : "The draft is cancelled. This can't be undone."}</p>
        <Textarea label="Reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Dialog>
    </>
  );
}
