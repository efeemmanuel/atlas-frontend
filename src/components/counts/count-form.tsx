/** Start a stock count: which warehouse, what to count, and who counts. */
'use client';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { inTreeOrder, Category } from '@/components/products/categories';
import { locationsUrl, productsUrl, toPlace, toProduct } from '@/components/stock/pickers';
import { Button, FormPage, FormSection, Input, ListSelect, Option, SearchSelect, Segmented, Switch, Textarea } from '@/components/ui';
import { X } from 'lucide-react';
import { api } from '@/lib/api';
import { todayIn } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

type Scope = 'all' | 'categories' | 'products';
const HELP: Record<Scope, string> = { all: 'Everything Atlas has at that warehouse goes on the sheet.', categories: 'A little at a time: one category this week, another the next.', products: 'Good for a quick check of a few products.' };

export function CountForm({ location, onClose, onDone }: { location: Option | null; onClose: () => void; onDone: (id: string) => void }) {
  const s = useSession();
  const { busy, error, run } = useSave();
  const { f, set, bind, dirty } = useForm({ location, name: '', scope: 'all' as Scope, categories: [] as Option[], products: [] as Option[], counters: [] as Option[], blind: true, dueOn: '', note: '' });
  const seesProducts = s.can('products.view');
  const categories = useGet<Category[]>(seesProducts ? '/product-categories' : null).data ?? [];
  const save = () => run(async () => {
    const saved = await api<{ id: string }>('/stock-counts', { method: 'POST', body: {
      locationId: f.location?.id, name: text(f.name), scope: f.scope, blind: f.blind, dueOn: f.dueOn || null, note: text(f.note), counterIds: f.counters.map((x) => x.id),
      ...(f.scope === 'categories' && { categoryIds: f.categories.map((x) => x.id) }), ...(f.scope === 'products' && { productIds: f.products.map((x) => x.id) }),
    } });
    onDone(saved.id);
  });
  return (
    <FormPage back={{ href: '/stock-counts', label: 'Stock counts' }} title="Start a stock count" submitLabel="Start counting" onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}>
      <FormSection title="What to count">
        <SearchSelect label="Warehouse" required placeholder="Search warehouses" value={f.location} onChange={(l) => set({ location: l, counters: [] })} url={locationsUrl(s.branchId, true)} toOption={toPlace} />
        {seesProducts && (
          <div className="space-y-2">
            <Segmented label="What to count" value={f.scope} onChange={(scope) => set({ scope })} items={[{ value: 'all', label: 'Everything there' }, { value: 'categories', label: 'By category' }, { value: 'products', label: 'Some products' }]} />
            <p className="text-xs text-muted">{HELP[f.scope]}</p>
          </div>
        )}
        {f.scope === 'categories' && <Many label="Categories" help="Sub-categories come along." value={f.categories} onChange={(x) => set({ categories: x })} pick={(add) => <ListSelect label="Categories" placeholder="Add a category" value="" options={inTreeOrder(categories).filter((c) => !f.categories.some((x) => x.id === c.id)).map((c) => ({ id: c.id, label: c.path }))} onChange={(id) => { const c = categories.find((x) => x.id === id); if (c) add({ id, label: c.name }); }} />} />}
        {f.scope === 'products' && <Many label="Products" help="Products with batches come with every batch that is there." value={f.products} onChange={(x) => set({ products: x })} pick={(add) => <SearchSelect label="Products" placeholder="Search name, SKU or barcode" value={null} onChange={(p) => p && add(p)} url={productsUrl} toOption={toProduct} />} />}
      </FormSection>
      <FormSection title="Who counts" hint="Somebody else approves it afterwards: their line manager, or anyone who may approve stock counts.">
        {f.location
          ? <Many label="Who counts" help="They get a notification. Leave it empty and anyone there who may count can fill in the sheet." value={f.counters} onChange={(x) => set({ counters: x })} pick={(add) => <SearchSelect key={f.location!.id} label="Who counts" placeholder="Add somebody" value={null} onChange={(p) => p && add(p)} url={(q) => `/stock-counts/people?locationId=${f.location!.id}&q=${q}`} toOption={(p: { id: string; name: string }) => ({ id: p.id, label: p.name })} empty="Nobody may count at this warehouse yet. Give a role the permission “Count stock”." />} />
          : <p className="text-sm text-muted">Choose the warehouse first.</p>}
        <Switch checked={f.blind} onChange={(blind) => set({ blind })} label="Hide what the system says" help="Whoever counts doesn't see the figure Atlas has, so they write down what is really there." />
      </FormSection>
      <FormSection title="Details">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" placeholder="Month-end count" maxLength={100} {...bind('name')} />
          <Input label="Finish by" type="date" min={todayIn(s.branding.timezone)} {...bind('dueOn')} />
        </div>
        <Textarea label="Note" placeholder="Start with the cold room" maxLength={1000} {...bind('note')} />
      </FormSection>
    </FormPage>
  );
}

/** Several records, chosen one at a time. */
function Many({ label, help, value, onChange, pick }: { label: string; help?: string; value: Option[]; onChange: (v: Option[]) => void; pick: (add: (o: Option) => void) => React.ReactNode }) {
  const [round, setRound] = useState(0);
  return (
    <div className="space-y-2">
      <div key={round}>{pick((o) => { if (!value.some((x) => x.id === o.id)) onChange([...value, { id: o.id, label: o.label }]); setRound((r) => r + 1); })}</div>
      {value.length > 0 && (
        <ul aria-label={`${label} chosen`} className="flex flex-wrap gap-2">
          {value.map((o) => (
            <li key={o.id} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 py-0.5 pl-3 pr-0.5 text-sm text-fg">
              {o.label}
              <Button size="icon" variant="ghost" className="h-6! w-6!" aria-label={`Remove ${o.label}`} icon={<X className="h-3.5 w-3.5" />} onClick={() => onChange(value.filter((x) => x.id !== o.id))} />
            </li>
          ))}
        </ul>
      )}
      {help && <p className="text-xs text-muted">{help}</p>}
    </div>
  );
}
