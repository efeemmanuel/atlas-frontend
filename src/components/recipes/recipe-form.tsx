/** Write a recipe, or a new version of one. Where a second person approves everything, it waits before production follows it. */
'use client';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, FormPage, FormSection, Input, Notice, Option, SearchSelect, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Recipe, toMix } from './types';

type Pick = Option & { unitCode: string };
interface Line { key: number; product: Pick | null; quantity: string; waste: string }
const pickOf = (x: { productId: string; unitCode: string; sku: string }, label: string): Pick => ({ id: x.productId, label, note: x.sku, unitCode: x.unitCode });

export function RecipeForm({ from, onClose, onSaved }: { from: Recipe | null; onClose: () => void; onSaved: (id: string) => void }) {
  const toast = useToast();
  const waits = useSession().branding.approvals === 'all';
  const { busy, error, run } = useSave();
  const { f, set, bind, dirty } = useForm({
    product: from ? pickOf(from, from.product) : (null as Pick | null), makes: from ? String(from.makes) : '', allowance: String(from?.allowance ?? 2), note: from?.note ?? '',
    lines: from ? from.lines.map((l, i): Line => ({ key: i + 1, product: pickOf(l, l.name), quantity: String(l.quantity), waste: l.waste ? String(l.waste) : '' })) : [{ key: 1, product: null, quantity: '', waste: '' } as Line],
  });
  const [nextKey, setNextKey] = useState(f.lines.length + 1);
  const change = (key: number, c: Partial<Line>) => set({ lines: f.lines.map((l) => (l.key === key ? { ...l, ...c } : l)) });
  const save = () => run(async () => {
    const r = await api<Recipe>('/recipes', { method: 'POST', body: { productId: f.product?.id, makes: Number(f.makes), allowance: Number(f.allowance) || 0, note: text(f.note) ?? undefined, lines: f.lines.map((l) => ({ productId: l.product?.id, quantity: Number(l.quantity), waste: Number(l.waste) || 0 })) } });
    toast(r.status === 'active' ? `Version ${r.version} is in use.` : `Version ${r.version} sent for approval.`);
    onSaved(r.id);
  });
  return (
    <FormPage back={{ href: '/recipes', label: 'Recipes' }} title={from ? `Change the recipe of ${from.product}` : 'New recipe'} submitLabel={waits ? 'Send for approval' : 'Save recipe'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}>
      {waits && <Notice tone="info">Somebody else approves this first. {from?.status === 'active' ? `Production follows version ${from.version} until then.` : 'Until then nothing changes in production.'}</Notice>}
      <FormSection title="What it makes">
        <SearchSelect<Pick> label="Product" required disabled={!!from} placeholder="Search name, SKU or barcode" value={f.product} onChange={(product) => set({ product })} url={(q) => `/products?status=active&search=${q}`} toOption={toMix} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={`One mix makes${f.product ? ` (${f.product.unitCode})` : ''}`} type="number" required min={0.001} step="0.001" help="How many come out of the amounts below" {...bind('makes')} />
          <Input label="Allowed difference (%)" type="number" required min={0} max={25} step="0.01" help="Real use further away than this needs a reason" {...bind('allowance')} />
        </div>
      </FormSection>
      <FormSection title="What goes in">
        {f.lines.map((l, i) => (
          <div key={l.key} role="group" aria-label={`Material ${i + 1}`} className="space-y-3 rounded-ctl border border-line p-3">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1"><SearchSelect<Pick> label="Material" required placeholder="Search name, SKU or barcode" value={l.product} onChange={(product) => change(l.key, { product })} url={(q) => `/products?status=active&search=${q}`} toOption={toMix} /></div>
              {f.lines.length > 1 && <Button size="icon" variant="ghost" aria-label={`Remove material ${i + 1}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => set({ lines: f.lines.filter((x) => x.key !== l.key) })} />}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input label={`Quantity${l.product ? ` (${l.product.unitCode})` : ''}`} type="number" required min={0.001} step="0.001" value={l.quantity} onChange={(e) => change(l.key, { quantity: e.target.value })} />
              <Input label="Normal loss (%)" type="number" min={0} max={50} step="0.01" placeholder="0" value={l.waste} onChange={(e) => change(l.key, { waste: e.target.value })} />
            </div>
          </div>
        ))}
        <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => { set({ lines: [...f.lines, { key: nextKey, product: null, quantity: '', waste: '' }] }); setNextKey(nextKey + 1); }}>Add material</Button>
      </FormSection>
      <Textarea label="Note" maxLength={1000} help="How it is made, or why it changes" {...bind('note')} />
    </FormPage>
  );
}
