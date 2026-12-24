/** Adjust stock (count, damage, loss, found) and enter a location's opening stock. Both ask first: they take effect at once. */
'use client';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Confirm, FormPage, Input, ListSelect, Notice, Option, PhotoPicker, Picked, SearchSelect, Segmented, Select, Textarea, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, num } from '@/lib/format';
import { text, useForm, useList, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { FullAdjustment, Reason } from './adjustment-types';
import { blankLine, incomingBody, IncomingLines } from './incoming-lines';
import { locationsUrl, ProductOption, productsUrl, toPlace, toProduct } from './pickers';

type Type = 'count' | 'damage' | 'loss' | 'found';
interface Line { key: number; product: ProductOption | null; batchId: string; quantity: string }

const BACK = { href: '/stock-adjustments', label: 'Adjustments' };
const HELP: Record<Type, string> = {
  count: 'Enter what you counted. Atlas works out the difference.',
  damage: 'Enter how many to take out as damaged.',
  loss: 'Enter how many are missing.',
  found: 'Enter how many extra you found.',
};

export function AdjustmentForm({ location, onClose, onDone }: { location: Option | null; onClose: () => void; onDone: (id: string) => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [asking, setAsking] = useState(false);
  // With theft protection it is a report: somebody else decides, and stock waits for that.
  const rules = s.branding.protection, report = rules.losses;
  // With Stock counts on, counting has its own place, where somebody else approves it.
  const counted = s.moduleOn('counts');
  const { f, set, bind, dirty } = useForm({ type: (counted ? 'damage' : 'count') as Type, location, reasonId: '', note: '', lines: [{ key: 1, product: null, batchId: '', quantity: '' }] as Line[] });
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [reasons, setReasons] = useState<Reason[]>([]);
  const [loadError, setLoadError] = useState('');
  useEffect(() => {
    api<Reason[]>('/adjustment-reasons').then((r) => setReasons(r.filter((x) => x.isActive)), (e) => setLoadError(e.message));
  }, []);
  const setLine = (key: number, c: Partial<Line>) => set({ lines: f.lines.map((l) => (l.key === key ? { ...l, ...c } : l)) });

  const save = () => {
    setAsking(false);
    run(async () => {
      const lines = f.lines.map((l) => ({
        productId: l.product?.id,
        ...(l.product?.isBatchTracked && { batchId: l.batchId }),
        [f.type === 'count' ? 'countedQuantity' : 'quantity']: Number(l.quantity),
      }));
      const saved = await api<{ id: string; number: string }>(report ? '/losses' : '/stock-adjustments', { method: 'POST', body: { type: f.type, locationId: f.location?.id, reasonId: f.reasonId, note: text(f.note), lines, ...(report && { photoIds: photos.map((p) => p.id) }) } });
      toast(report ? `${saved.number} sent. Somebody else decides now.` : `${saved.number} saved. Stock is updated.`);
      onDone(saved.id);
    });
  };

  return (
    <>
      <FormPage back={report ? { href: '/losses', label: 'Damage & losses' } : BACK} title={report ? 'Report damage or loss' : 'Adjust stock'} submitLabel={report ? 'Send report' : 'Adjust stock'} onClose={onClose} onSubmit={() => setAsking(true)} busy={busy} error={error || loadError} dirty={dirty || photos.length > 0}>
        <div className="space-y-2">
          <Segmented label="Type" value={f.type} onChange={(type) => set({ type, lines: f.lines.map((l) => ({ ...l, batchId: '' })) })} items={[...(counted ? [] : [{ value: 'count' as const, label: 'Count' }]), { value: 'damage', label: 'Damage' }, { value: 'loss', label: 'Loss' }, { value: 'found', label: 'Found' }]} />
          <p className="text-xs text-muted">{HELP[f.type]}{counted && s.can('counts.start') && <> To count stock, <TextLink href="/stock-counts/new">start a stock count</TextLink>.</>}</p>
        </div>
        <SearchSelect label="Warehouse" required placeholder="Search warehouses" value={f.location} onChange={(l) => set({ location: l, lines: f.lines.map((x) => ({ ...x, batchId: '' })) })} url={locationsUrl(s.branchId, true)} toOption={toPlace} />
        <Select label="Reason" required {...bind('reasonId')}>
          <option value="" disabled>Choose…</option>
          {reasons.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </Select>
        <section className="space-y-3 border-t border-line pt-4">
          <h3 className="text-sm font-semibold text-fg">Products</h3>
          {f.lines.map((l, i) => (
            <div key={l.key} role="group" aria-label={`Line ${i + 1}`} className="space-y-3 rounded-ctl border border-line p-3">
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1"><SearchSelect label="Product" required placeholder="Search name, SKU or barcode" value={l.product} onChange={(p) => setLine(l.key, { product: p, batchId: '' })} url={productsUrl} toOption={toProduct} /></div>
                {f.lines.length > 1 && <Button size="icon" variant="ghost" aria-label={`Remove line ${i + 1}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => set({ lines: f.lines.filter((x) => x.key !== l.key) })} />}
              </div>
              {l.product && f.location && <OnHand key={`${l.product.id}|${f.location.id}|${f.type === 'found'}`} product={l.product} locationId={f.location.id} anyBatch={f.type === 'found'} batchId={l.batchId} onBatch={(batchId) => setLine(l.key, { batchId })} />}
              <Input label={`${f.type === 'count' ? 'Counted' : 'Quantity'}${l.product ? ` (${l.product.unitCode})` : ''}`} type="number" required min={f.type === 'count' ? 0 : 0.001} step="0.001" value={l.quantity} onChange={(e) => setLine(l.key, { quantity: e.target.value })} />
            </div>
          ))}
          <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => set({ lines: [...f.lines, { key: Math.max(...f.lines.map((l) => l.key)) + 1, product: null, batchId: '', quantity: '' }] })}>Add product</Button>
        </section>
        {report && <PhotoPicker label="Photos" help={rules.photo && f.type === 'damage' ? 'Show the damage. Each photo can be used for one report only.' : 'If you can.'} max={4} required={rules.photo && f.type === 'damage'} photos={photos} onChange={setPhotos} upload={sendPhoto} />}
        <Textarea label="Note" maxLength={1000} {...bind('note')} />
      </FormPage>
      <Confirm open={asking} onClose={() => setAsking(false)} onConfirm={save} title={report ? 'Send this report?' : `Adjust stock at ${f.location?.label}?`} confirmLabel={report ? 'Send report' : 'Adjust stock'}>
        {report ? `${rules.witness ? 'A second person looks at the goods, then somebody else decides.' : 'Somebody else decides.'} Stock changes only after that${f.type === 'found' ? '' : ', and the goods are held until then'}.` : 'Stock changes straight away. To correct a mistake you make another adjustment.'}
      </Confirm>
    </>
  );
}

const sendPhoto = async (file: Blob) => {
  const body = new FormData();
  body.append('file', file, 'photo.jpg');
  return (await api<{ id: string }>('/losses/photos', { method: 'POST', body })).id;
};

interface StockRow { batchId: string | null; batchNumber: string | null; expiresAt: string | null; onHand: number }
interface BatchRow { id: string; batchNumber: string; expiresAt: string | null }

/** What the system says is there now, and the batch picker for batch-tracked products. */
function OnHand({ product, locationId, anyBatch, batchId, onBatch }: { product: ProductOption; locationId: string; anyBatch: boolean; batchId: string; onBatch: (id: string) => void }) {
  const here = useList<StockRow>('/stock', { productId: product.id, locationId, includeEmpty: 'true' }, 200);
  if (here.error) return <Notice>{here.error}</Notice>;
  if (here.loading) return <p className="text-xs text-muted">Checking stock…</p>;
  const rows = here.rows ?? [];
  if (!product.isBatchTracked) return <p className="text-xs text-muted">{num(rows[0]?.onHand ?? 0)} {product.unitCode} on hand now</p>;
  if (anyBatch) return <AnyBatch product={product} here={rows} batchId={batchId} onBatch={onBatch} />;
  if (!rows.length) return <Notice tone="warn">No batch of this product has been at this warehouse. Use Found, or receive it with a goods receipt.</Notice>;
  return <BatchSelect batches={rows.map((r) => ({ id: r.batchId!, batchNumber: r.batchNumber!, expiresAt: r.expiresAt }))} here={rows} unit={product.unitCode} batchId={batchId} onBatch={onBatch} />;
}

/** Found stock can belong to a batch this location never held. */
function AnyBatch({ product, ...rest }: { product: ProductOption; here: StockRow[]; batchId: string; onBatch: (id: string) => void }) {
  const all = useList<BatchRow>('/batches', { productId: product.id }, 200);
  if (all.error) return <Notice>{all.error}</Notice>;
  if (all.loading) return <p className="text-xs text-muted">Loading batches…</p>;
  if (!all.rows?.length) return <Notice tone="warn">This product has no batches yet. Bring it in with a goods receipt.</Notice>;
  return <BatchSelect batches={all.rows} unit={product.unitCode} {...rest} />;
}

function BatchSelect({ batches, here, unit, batchId, onBatch }: { batches: BatchRow[]; here: StockRow[]; unit: string; batchId: string; onBatch: (id: string) => void }) {
  return (
    <ListSelect label="Batch" required placeholder="Search batches" value={batchId} onChange={onBatch} options={batches.map((b) => ({ id: b.id, label: b.batchNumber, note: `${num(here.find((r) => r.batchId === b.id)?.onHand ?? 0)} ${unit} here${b.expiresAt ? ` · expires ${day(b.expiresAt)}` : ''}` }))} />
  );
}

export function OpeningForm({ location, onClose, onDone }: { location: Option | null; onClose: () => void; onDone: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [asking, setAsking] = useState(false);
  const { f, set, bind, dirty } = useForm({ location, note: '', lines: [blankLine()] });
  const save = () => {
    setAsking(false);
    run(async () => {
      const saved = await api<FullAdjustment>('/stock/opening-balances', { method: 'POST', body: { locationId: f.location?.id, note: text(f.note), lines: incomingBody(f.lines) } });
      toast(`${saved.number} saved. The opening stock is in.`);
      onDone();
    });
  };
  return (
    <>
      <FormPage back={{ href: '/stock', label: 'Stock levels' }} title="Opening stock" submitLabel="Save opening stock" onClose={onClose} onSubmit={() => setAsking(true)} busy={busy} error={error} dirty={dirty}>
        <Notice tone="info">What a warehouse already holds when you start using Atlas. It can be entered once per warehouse, so list every product.</Notice>
        <SearchSelect label="Warehouse" required placeholder="Search warehouses" value={f.location} onChange={(l) => set({ location: l })} url={locationsUrl(s.branchId, true)} toOption={toPlace} />
        <IncomingLines lines={f.lines} onChange={(lines) => set({ lines })} />
        <Textarea label="Note" maxLength={1000} {...bind('note')} />
      </FormPage>
      <Confirm open={asking} onClose={() => setAsking(false)} onConfirm={save} title={`Save opening stock for ${f.location?.label}?`} confirmLabel="Save opening stock">
        This can only be done once for this location. Later changes are made with receipts and adjustments.
      </Confirm>
    </>
  );
}
