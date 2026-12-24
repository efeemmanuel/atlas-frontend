/** One goods receipt's page. Drafts can be edited and posted; anything not voided can be voided. */
'use client';
import { useEffect, useState } from 'react';
import { Badge, Button, Confirm, Dialog, Fact, Facts, Notice, Panel, RecordPage, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, exactMoney, num, words } from '@/lib/format';
import { text, useRecords, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { toProduct, useCanWriteReceipts } from './pickers';
import { ReceiptForm } from './receipt-form';
import { FullReceipt } from './receipt-types';

type Named = { id: string; name: string };

export function ReceiptDetail({ id }: { id: string }) {
  const s = useSession();
  const canWrite = useCanWriteReceipts();
  const toast = useToast();
  const [r, setReceipt] = useState<FullReceipt>();
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState(false);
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

  const change = (action: 'post' | 'void') =>
    run(async () => {
      setReceipt(await api(`/goods-receipts/${id}/${action}`, { method: 'POST', body: action === 'void' ? { reason: text(reason) } : undefined }));
      toast(action === 'post' ? `${r!.number} posted. The stock is in.` : `${r!.number} voided.`);
      setAsking(null);
    });
  const ask = (what: 'post' | 'void') => {
    setError('');
    setReason('');
    setAsking(what);
  };
  const may = { post: s.can('inventory.receive'), void: s.can('inventory.void') };

  if (r && editing)
    return (
      <ReceiptForm
        receipt={r}
        products={Object.fromEntries(r.lines.map((l) => [l.productId, toProduct(products[l.productId])]))}
        location={{ id: r.locationId, label: locations[r.locationId]?.name ?? 'Current warehouse' }}
        supplier={r.supplierPartnerId ? { id: r.supplierPartnerId, label: suppliers[r.supplierPartnerId]?.name ?? 'Current supplier' } : null}
        onClose={() => setEditing(false)}
        onSaved={(saved) => { setReceipt(saved); setEditing(false); }}
      />
    );
  return (
    <>
      <RecordPage
        back={{ href: '/goods-receipts', label: 'Goods receipts' }}
        title={r?.number ?? 'Goods receipt'}
        badge={r && <Badge status={r.status}>{words(r.status)}</Badge>}
        error={loadError}
        loading={!r}
        actions={
          <>
            {may.void && r && r.status !== 'voided' && <Button variant="ghost" onClick={() => ask('void')}>Void</Button>}
            {canWrite && r?.status === 'draft' && <Button variant="secondary" disabled={!ready} onClick={() => setEditing(true)}>Edit</Button>}
            {may.post && r?.status === 'draft' && <Button onClick={() => ask('post')}>Post receipt</Button>}
          </>
        }
      >
        {r && (
          <>
            {r.status === 'draft' && <Notice tone="info">Nothing is in stock yet. Post the receipt to add it.</Notice>}
            {r.voidReason && <Notice tone="neutral" title="Voided">{r.voidReason}</Notice>}
            <Panel title="Details">
              <Facts>
                <Fact label="Warehouse">{locations[r.locationId]?.name ?? '—'}</Fact>
                <Fact label="Received">{day(r.receivedAt)}</Fact>
                {seesSuppliers && <Fact label="Supplier">{(r.supplierPartnerId && suppliers[r.supplierPartnerId]?.name) || '—'}</Fact>}
                <Fact label="Reference">{r.reference ?? '—'}</Fact>
                {r.note && <Fact label="Note">{r.note}</Fact>}
              </Facts>
            </Panel>
            <Panel title="Products">
              <ul className="divide-y divide-line text-sm">
                {r.lines.map((l) => (
                  <li key={l.id} className="flex justify-between gap-3 py-3">
                    <span className="min-w-0 text-fg">
                      {products[l.productId]?.name ?? `Line ${l.lineNumber}`}
                      {l.batchNumber && <span className="block text-xs text-muted">Batch {l.batchNumber}{l.expiresAt && ` · expires ${day(l.expiresAt)}`}</span>}
                    </span>
                    <span className="shrink-0 tabular-nums text-fg">{num(l.quantity)} {products[l.productId]?.unitCode}{l.unitCost !== null && <span className="block text-right text-xs text-muted">at {exactMoney(l.unitCost, s.branding.currency)}</span>}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          </>
        )}
      </RecordPage>
      <Confirm open={asking === 'post'} onClose={() => setAsking(null)} onConfirm={() => change('post')} title={`Post ${r?.number}?`} confirmLabel="Post receipt" busy={busy}>
        <p>This adds the stock at {(r && locations[r.locationId]?.name) ?? 'the warehouse'}. The receipt can&apos;t be edited afterwards.</p>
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
