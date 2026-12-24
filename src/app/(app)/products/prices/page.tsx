/** What each product sells for and what it costs, many at once. Changes stay here while you search or turn pages, and are saved together. */
'use client';
import { useState } from 'react';
import { useCanSetCosts, useCanSetPrices } from '@/components/products/prices';
import { Button, Confirm, DataTable, EmptyState, Input, Notice, PageHeader, PageNotFound, Pager, Panel, QuickFilters, SearchBox, Tabs, Toolbar, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { exactMoney } from '@/lib/format';
import { useList, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

type What = 'price' | 'cost';
interface Row { id: string; name: string; sku: string; unitCode: string; price: number | null; costPrice: number | null }
const TEXT = {
  price: { one: 'price', many: 'prices', now: 'Price now', next: 'New price', none: 'No price yet', trait: 'no_price', all: 'Every product has a price', digits: 2 },
  cost: { one: 'cost price', many: 'cost prices', now: 'Cost now', next: 'New cost', none: 'No cost yet', trait: 'no_cost', all: 'Every product has a cost price', digits: 4 },
};

export default function PricesPage() {
  const prices = useCanSetPrices();
  const costs = useCanSetCosts();
  const [picked, setPicked] = useState<What>();
  const what = picked ?? (prices ? 'price' : 'cost');
  if (!prices && !costs) return <PageNotFound />;
  return <Table key={what} what={what} tabs={prices && costs && <Tabs value={what} onChange={setPicked} items={[{ value: 'price', label: 'What they sell for' }, { value: 'cost', label: 'What they cost you' }]} />} />;
}

function Table({ what, tabs }: { what: What; tabs: React.ReactNode }) {
  const s = useSession();
  const toast = useToast();
  const t = TEXT[what];
  const now = (p: Row) => (what === 'price' ? p.price : p.costPrice);
  const [q, setQ] = useState('');
  const [trait, setTrait] = useState('');
  const [typed, setTyped] = useState<Record<string, { row: Row; value: string }>>({});
  const [asking, setAsking] = useState(false);
  const list = useList<Row>('/products', { search: q, trait, status: 'active', sort: 'name' }, 50);
  const { busy, error, run } = useSave();

  const valueOf = (v: string) => (v.trim() === '' ? null : Number(v));
  const step = 10 ** t.digits;
  const changed = Object.values(typed).filter((x) => valueOf(x.value) !== now(x.row));
  const wrong = changed.filter((x) => { const p = valueOf(x.value); return p !== null && !(p >= 0 && Math.round(p * step) / step === p); });
  const lower = what === 'price' ? changed.filter((x) => { const p = valueOf(x.value); return x.row.price !== null && (p === null || p < x.row.price); }) : [];
  const cur = s.branding.currency;
  const count = `${changed.length} ${changed.length === 1 ? t.one : t.many}`;
  const save = () => run(async () => {
    const rows = changed.map((x) => ({ id: x.row.id, value: valueOf(x.value) }));
    await api(`/products/${what}s`, { method: 'PUT', body: what === 'price' ? { prices: rows.map((r) => ({ id: r.id, price: r.value })) } : { costs: rows.map((r) => ({ id: r.id, cost: r.value })) } });
    toast(`${count} saved.`);
    setTyped({});
    setAsking(false);
    list.reload();
  });

  return (
    <div>
      <PageHeader back={{ href: '/products', label: 'Products' }} title="Prices" subtitle={what === 'price' ? `What one unit sells for, in ${cur}` : `What one unit costs you, in ${cur}. Receiving goods at a known cost keeps it up to date.`} actions={<Button disabled={!changed.length || !!wrong.length} onClick={() => setAsking(true)}>{changed.length ? `Save ${count}` : `Save ${t.many}`}</Button>} />
      {tabs && <div className="mb-4">{tabs}</div>}
      {(list.error || (error && !asking)) && <div className="mb-4"><Notice>{list.error || error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar tiles={false} search={<SearchBox value={q} onChange={setQ} placeholder="Search name, SKU or barcode" />} />
        <QuickFilters value={trait} onChange={setTrait} items={[{ value: '', label: 'All products' }, { value: t.trait, label: t.none }]} />
        <DataTable
          rows={list.rows} loading={list.loading} rowKey={(p) => p.id}
          columns={[
            { key: 'name', header: 'Product', cell: (p) => <><span className="font-medium">{p.name}</span><span className="block text-xs text-muted">{p.sku}</span></> },
            { key: 'now', header: t.now, align: 'right', cell: (p) => (now(p) === null ? <span className="text-muted">Not set</span> : <span className="tabular-nums">{exactMoney(now(p), cur)}</span>) },
            { key: 'new', header: t.next, cell: (p) => (
              <div className="w-40"><Input aria-label={`${t.next} of ${p.name}`} type="number" min={0} step={1 / step} inputMode="decimal" value={typed[p.id]?.value ?? now(p) ?? ''} error={wrong.some((x) => x.row.id === p.id) ? `At most ${t.digits} decimals, not below zero` : undefined} onChange={(e) => setTyped((x) => ({ ...x, [p.id]: { row: p, value: e.target.value } }))} /></div>
            ) },
            { key: 'unit', header: 'Per', cell: (p) => p.unitCode },
          ]}
          empty={<EmptyState title={trait && !q ? t.all : 'No products match'}>{trait && !q ? 'Nothing left to do here.' : 'Try another search.'}</EmptyState>}
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
      <Confirm open={asking} onClose={() => setAsking(false)} onConfirm={save} busy={busy} title={`Save ${count}?`} confirmLabel="Save">
        {error && <Notice>{error}</Notice>}
        {what === 'cost' ? 'New invoices use these to work out profit. Invoices already made keep the cost they have.' : <>{lower.length ? `${lower.length} ${lower.length === 1 ? 'price goes' : 'prices go'} down.${s.branding.protection.prices ? ' The other owners are told.' : ''} ` : ''}Orders already confirmed keep the price they have.</>}
      </Confirm>
    </div>
  );
}
