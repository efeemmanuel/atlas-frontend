/** The product lines of anything that brings stock in: goods receipts and opening stock. */
'use client';
import { Plus, Trash2 } from 'lucide-react';
import { Button, Input, SearchSelect } from '@/components/ui';
import { ReadHint } from '@/components/captures/parts';
import type { Reading } from '@/components/captures/types';
import { api } from '@/lib/api';
import { number, text } from '@/lib/records';
import { useSession } from '@/lib/session';
import { activeProductsUrl, ProductOption, toProduct } from './pickers';

export interface IncomingLine {
  key: number;
  product: ProductOption | null;
  quantity: string;
  batchNumber: string;
  manufacturedAt: string;
  expiresAt: string;
  /** What one unit cost; only for who may see costs. */
  unitCost?: string;
  /** What was read from the supplier's paper, when the receipt starts from one. */
  read?: Reading;
}
export const blankLine = (key = 1): IncomingLine => ({ key, product: null, quantity: '', batchNumber: '', manufacturedAt: '', expiresAt: '' });

/** What the API expects. Batch details go only with batch-tracked products. */
export const incomingBody = (lines: IncomingLine[]) =>
  lines.map((l) => ({
    productId: l.product?.id,
    quantity: Number(l.quantity),
    ...(l.unitCost !== undefined && { unitCost: number(l.unitCost) }),
    ...(l.product?.isBatchTracked && { batchNumber: l.batchNumber, manufacturedAt: text(l.manufacturedAt), expiresAt: text(l.expiresAt) }),
  }));

/** Quantity, and the batch details when the product has batches. */
export function IncomingFields({ line: l, onChange }: { line: IncomingLine; onChange: (c: Partial<IncomingLine>) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Input label={`Quantity${l.product ? ` (${l.product.unitCode})` : ''}`} type="number" required min={0.001} step="0.001" value={l.quantity} onChange={(e) => onChange({ quantity: e.target.value })} />
      {l.product?.isBatchTracked && (
        <>
          <Input label="Batch number" required maxLength={50} value={l.batchNumber} onChange={(e) => onChange({ batchNumber: e.target.value })} />
          <Input label="Made on" type="date" value={l.manufacturedAt} onChange={(e) => onChange({ manufacturedAt: e.target.value })} />
          <Input label="Expires on" type="date" required={l.product.hasExpiry} min={l.manufacturedAt || undefined} value={l.expiresAt} onChange={(e) => onChange({ expiresAt: e.target.value })} />
        </>
      )}
    </div>
  );
}

export function IncomingLines({ lines, onChange }: { lines: IncomingLine[]; onChange: (lines: IncomingLine[]) => void }) {
  const s = useSession();
  const change = (key: number, c: Partial<IncomingLine>) => onChange(lines.map((l) => (l.key === key ? { ...l, ...c } : l)));
  return (
    <section className="space-y-3 border-t border-line pt-4">
      <h3 className="text-sm font-semibold text-fg">Products</h3>
      {lines.map((l, i) => (
        <div key={l.key} role="group" aria-label={`Line ${i + 1}`} className="space-y-3 rounded-ctl border border-line p-3">
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <SearchSelect label="Product" required placeholder="Search name, SKU or barcode" value={l.product} onChange={(p) => change(l.key, { product: p })} url={activeProductsUrl} toOption={toProduct} />
            </div>
            {lines.length > 1 && <Button size="icon" variant="ghost" aria-label={`Remove line ${i + 1}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => onChange(lines.filter((x) => x.key !== l.key))} />}
          </div>
          {/* The full product says whether it needs a batch. If it can't be fetched, the search box above still works. */}
          <ReadHint reading={l.read} chosen={!!l.product} onPick={(id) => api(`/products/${id}`).then((p) => change(l.key, { product: toProduct(p) }), () => undefined)} />
          <IncomingFields line={l} onChange={(c) => change(l.key, c)} />
          {s.can('private.costs') && <Input label={`Cost of one${l.product ? ` ${l.product.unitCode}` : ''} (${s.branding.currency})`} type="number" min={0} step="0.0001" inputMode="decimal" help="Used to work out profit. Leave it empty when you don't know." value={l.unitCost ?? ''} onChange={(e) => change(l.key, { unitCost: e.target.value })} />}
        </div>
      ))}
      <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => onChange([...lines, blankLine(Math.max(...lines.map((l) => l.key)) + 1)])}>Add product</Button>
    </section>
  );
}
