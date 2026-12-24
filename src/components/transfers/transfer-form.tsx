/** Plan a transfer between two of the business's locations, or edit a draft. Nothing moves until it is confirmed and dispatched. */
'use client';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, FormPage, FormSection, Input, ListSelect, Notice, Option, SearchSelect, Textarea, useToast } from '@/components/ui';
import { activeProductsUrl, locationsUrl, ProductOption, toPlace, toProduct } from '@/components/stock/pickers';
import { api } from '@/lib/api';
import { day, num } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { FullTransfer } from './types';

interface Line { key: number; product: ProductOption | null; batchId: string; reason: string; quantity: string }
const blank = (key: number): Line => ({ key, product: null, batchId: '', reason: '', quantity: '' });

export function TransferForm({ transfer: t, products = {}, from, to = null, lines, onClose, onSaved }: { transfer?: FullTransfer; products?: Record<string, ProductOption>; from: Option | null; to?: Option | null; lines?: { key: number; product: ProductOption; quantity: string }[]; onClose: () => void; onSaved: (t: FullTransfer) => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const { f, set, bind, dirty } = useForm({
    from,
    to,
    arrives: t?.expectedArrivalAt ?? '',
    note: t?.note ?? '',
    lines: t?.lines.map((l): Line => ({ key: l.lineNumber, product: products[l.productId] ?? null, batchId: l.batchId ?? '', reason: l.batchOverrideReason ?? '', quantity: String(l.quantityRequested) })) ?? lines?.map((l): Line => ({ ...blank(l.key), ...l })) ?? [blank(1)],
  });
  const change = (key: number, c: Partial<Line>) => set({ lines: f.lines.map((l) => (l.key === key ? { ...l, ...c } : l)) });

  const save = () => {
    if (f.from?.id === f.to?.id) return setError('Choose two different warehouses.');
    run(async () => {
      const body = {
        sourceLocationId: f.from?.id,
        destinationLocationId: f.to?.id,
        expectedArrivalAt: text(f.arrives),
        note: text(f.note),
        lines: f.lines.map((l) => ({ productId: l.product?.id, quantity: Number(l.quantity), ...(l.product?.isBatchTracked && { batchId: text(l.batchId), batchOverrideReason: text(l.reason) }) })),
      };
      const saved = await api<FullTransfer>(t ? `/transfers/${t.id}` : '/transfers', { method: t ? 'PATCH' : 'POST', body });
      toast(t ? `${saved.number} saved.` : `${saved.number} created as a draft.`);
      onSaved(saved);
    });
  };

  return (
    <FormPage back={{ href: '/transfers', label: 'Transfers' }} title={t ? `Edit ${t.number}` : 'New transfer'} submitLabel={t ? 'Save' : 'Save draft'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}>
      <FormSection title="Where" hint="This saves a draft. Confirming it on the next page sets the stock aside.">
        <div className="grid gap-4 sm:grid-cols-2">
          <SearchSelect label="From" required placeholder="Search warehouses" value={f.from} onChange={(l) => set({ from: l, lines: f.lines.map((x) => ({ ...x, batchId: '', reason: '' })) })} url={locationsUrl(s.branchId, true)} toOption={toPlace} />
          <SearchSelect label="To" required placeholder="Search warehouses" value={f.to} onChange={(l) => set({ to: l })} url={locationsUrl('', true)} toOption={toPlace} />
          <Input label="Expected to arrive" type="date" {...bind('arrives')} />
        </div>
      </FormSection>
      <FormSection title="Products">
        {f.lines.map((l, i) => (
          <div key={l.key} role="group" aria-label={`Line ${i + 1}`} className="space-y-3 rounded-ctl border border-line p-3">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1"><SearchSelect label="Product" required placeholder="Search name, SKU or barcode" value={l.product} onChange={(p) => change(l.key, { product: p, batchId: '', reason: '' })} url={activeProductsUrl} toOption={toProduct} /></div>
              {f.lines.length > 1 && <Button size="icon" variant="ghost" aria-label={`Remove line ${i + 1}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => set({ lines: f.lines.filter((x) => x.key !== l.key) })} />}
            </div>
            <Input label={`Quantity${l.product ? ` (${l.product.unitCode})` : ''}`} type="number" required min={0.001} step="0.001" value={l.quantity} onChange={(e) => change(l.key, { quantity: e.target.value })} />
            {l.product && f.from && <Available key={`${l.product.id}|${f.from.id}`} line={l} product={l.product} locationId={f.from.id} onChange={(c) => change(l.key, c)} />}
          </div>
        ))}
        <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => set({ lines: [...f.lines, blank(Math.max(...f.lines.map((l) => l.key)) + 1)] })}>Add product</Button>
      </FormSection>
      <Textarea label="Note" maxLength={1000} {...bind('note')} />
    </FormPage>
  );
}

interface Batch { batchId: string; batchNumber: string; expiresAt: string | null; available: number }
/** Asks for more than any location holds, so every usable batch comes back, first to expire first. */
const EVERYTHING = 1e9;

/** What the location can send now, and which batch to take it from. */
function Available({ line: l, product, locationId, onChange }: { line: Line; product: ProductOption; locationId: string; onChange: (c: Partial<Line>) => void }) {
  const s = useSession();
  const sees = s.can('inventory.view');
  const [got, setGot] = useState<{ total: number; batches: Batch[] }>();
  const [error, setError] = useState('');
  useEffect(() => {
    if (sees) api(`/stock/suggest-batch?productId=${product.id}&locationId=${locationId}&quantity=${EVERYTHING}`).then((r) => setGot({ total: r.totalAvailable, batches: r.suggestions }), (e) => setError(e.message));
  }, [sees, product.id, locationId]);

  if (!sees) return product.isBatchTracked ? <Notice tone="warn">Choosing a batch needs permission to view stock. Someone who has it can add the batch before this is confirmed.</Notice> : null;
  if (error) return <Notice>{error}</Notice>;
  if (!got) return <p className="text-xs text-muted">Checking stock…</p>;
  if (!got.total) return <Notice tone="warn">None available at this warehouse.</Notice>;
  const unit = product.unitCode;
  if (!product.isBatchTracked) return <p className={`text-xs ${Number(l.quantity) > got.total ? 'text-warn' : 'text-muted'}`}>{num(got.total)} {unit} available there now</p>;

  const batch = got.batches.find((b) => b.batchId === l.batchId);
  const late = (b: Batch) => b.expiresAt ?? '9999-12-31';
  const notFirst = !!batch && late(batch) > late(got.batches[0]);
  return (
    <>
      <ListSelect label="Batch" required placeholder="Search batches" value={batch ? l.batchId : ''} onChange={(batchId) => onChange({ batchId, reason: '' })} help={batch && Number(l.quantity) > batch.available ? `Only ${num(batch.available)} ${unit} in this batch. Add another line for the rest.` : 'First to expire is on top'} options={got.batches.map((b) => ({ id: b.batchId, label: b.batchNumber, note: `${num(b.available)} ${unit} available${b.expiresAt ? ` · expires ${day(b.expiresAt)}` : ''}` }))} />
      {notFirst && <Input label={`Why not batch ${got.batches[0].batchNumber}, which expires first?`} required maxLength={500} value={l.reason} onChange={(e) => onChange({ reason: e.target.value })} />}
    </>
  );
}
