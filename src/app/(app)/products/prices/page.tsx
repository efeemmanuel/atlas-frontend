/** What each product sells for, many at once. Changes stay here while you search or turn pages, and are saved together. */
'use client';
import { useState } from 'react';
import { useCanSetPrices } from '@/components/products/prices';
import { Button, Confirm, DataTable, EmptyState, Input, Notice, PageHeader, PageNotFound, Pager, Panel, QuickFilters, SearchBox, Toolbar, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { exactMoney } from '@/lib/format';
import { useList, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

interface Row { id: string; name: string; sku: string; unitCode: string; price: number | null }

export default function PricesPage() {
  const s = useSession();
  const toast = useToast();
  const may = useCanSetPrices();
  const [q, setQ] = useState('');
  const [trait, setTrait] = useState('');
  const [typed, setTyped] = useState<Record<string, { row: Row; value: string }>>({});
  const [asking, setAsking] = useState(false);
  const list = useList<Row>('/products', { search: q, trait, status: 'active', sort: 'name' }, 50);
  const { busy, error, run } = useSave();
  if (!may) return <PageNotFound />;

  const priceOf = (v: string) => (v.trim() === '' ? null : Number(v));
  const changed = Object.values(typed).filter((t) => priceOf(t.value) !== t.row.price);
  const wrong = changed.filter((t) => { const p = priceOf(t.value); return p !== null && !(p >= 0 && Math.round(p * 100) / 100 === p); });
  const lower = changed.filter((t) => { const p = priceOf(t.value); return t.row.price !== null && (p === null || p < t.row.price); });
  const cur = s.branding.currency;
  const save = () => run(async () => {
    await api('/products/prices', { method: 'PUT', body: { prices: changed.map((t) => ({ id: t.row.id, price: priceOf(t.value) })) } });
    toast(`${changed.length} ${changed.length === 1 ? 'price' : 'prices'} saved.`);
    setTyped({});
    setAsking(false);
    list.reload();
  });

  return (
    <div>
      <PageHeader back={{ href: '/products', label: 'Products' }} title="Prices" subtitle={`What one unit sells for, in ${cur}`} actions={<Button disabled={!changed.length || !!wrong.length} onClick={() => setAsking(true)}>{changed.length ? `Save ${changed.length} ${changed.length === 1 ? 'price' : 'prices'}` : 'Save prices'}</Button>} />
      {(list.error || (error && !asking)) && <div className="mb-4"><Notice>{list.error || error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar tiles={false} search={<SearchBox value={q} onChange={setQ} placeholder="Search name, SKU or barcode" />} />
        <QuickFilters value={trait} onChange={setTrait} items={[{ value: '', label: 'All products' }, { value: 'no_price', label: 'No price yet' }]} />
        <DataTable
          rows={list.rows} loading={list.loading} rowKey={(p) => p.id}
          columns={[
            { key: 'name', header: 'Product', cell: (p) => <><span className="font-medium">{p.name}</span><span className="block text-xs text-muted">{p.sku}</span></> },
            { key: 'now', header: 'Price now', align: 'right', cell: (p) => (p.price === null ? <span className="text-muted">Not set</span> : <span className="tabular-nums">{exactMoney(p.price, cur)}</span>) },
            { key: 'new', header: 'New price', cell: (p) => (
              <div className="w-40"><Input aria-label={`New price of ${p.name}`} type="number" min={0} step="0.01" inputMode="decimal" value={typed[p.id]?.value ?? p.price ?? ''} error={wrong.some((t) => t.row.id === p.id) ? 'At most 2 decimals, not below zero' : undefined} onChange={(e) => setTyped((t) => ({ ...t, [p.id]: { row: p, value: e.target.value } }))} /></div>
            ) },
            { key: 'unit', header: 'Per', cell: (p) => p.unitCode },
          ]}
          empty={<EmptyState title={trait && !q ? 'Every product has a price' : 'No products match'}>{trait && !q ? 'Nothing left to do here.' : 'Try another search.'}</EmptyState>}
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
      <Confirm open={asking} onClose={() => setAsking(false)} onConfirm={save} busy={busy} title={`Save ${changed.length} ${changed.length === 1 ? 'price' : 'prices'}?`} confirmLabel="Save">
        {error && <Notice>{error}</Notice>}
        {lower.length ? `${lower.length} ${lower.length === 1 ? 'price goes' : 'prices go'} down.${s.branding.protection.prices ? ' The other owners are told.' : ''} ` : ''}Orders already confirmed keep the price they have.
      </Confirm>
    </div>
  );
}
