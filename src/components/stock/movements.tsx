/** The stock ledger: every change, newest first. Nothing here can be edited. */
'use client';
import { useState } from 'react';
import { DataTable, EmptyState, Input, Notice, Pager, Select } from '@/components/ui';
import { signed, when, words } from '@/lib/format';
import { useList, useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';
import { PlaceFilters, StockFilters } from './levels';

const TYPES = ['opening', 'receipt', 'production', 'consumption', 'issue', 'transfer_out', 'transfer_in', 'return', 'adjustment', 'transit_loss', 'reversal'];

const typeWords = (k: string) => (k === 'consumption' ? 'Used in production' : words(k));

interface Movement { id: string; productId: string; locationId: string; type: string; quantity: number; reasonCode: string | null; note: string | null; occurredAt: string }
interface Named { id: string; name: string; unitCode?: string }

export function MovementsTab(filters: StockFilters) {
  const s = useSession();
  const { product, location } = filters;
  const [type, setType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const list = useList<Movement>('/stock/movements', { productId: product?.id ?? '', locationId: location?.id ?? '', type, from, to });
  const products = useRecords<Named>('/products', s.can('products.view') ? (list.rows ?? []).map((m) => m.productId) : []);
  const locations = useRecords<Named>('/locations', s.can('locations.view') ? (list.rows ?? []).map((m) => m.locationId) : []);
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <PlaceFilters {...filters} />
        <div className="w-40">
          <Select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            {TYPES.map((k) => <option key={k} value={k}>{typeWords(k)}</option>)}
          </Select>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted">
          <Input type="date" aria-label="From" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          to
          <Input type="date" aria-label="To" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>
      {list.error && <div className="p-4"><Notice>{list.error}</Notice></div>}
      <DataTable
        rows={list.rows}
        loading={list.loading}
        rowKey={(m) => m.id}
        columns={[
          { key: 'when', header: 'When', className: 'whitespace-nowrap', cell: (m) => when(m.occurredAt, s.branding.timezone) },
          { key: 'type', header: 'Type', cell: (m) => typeWords(m.type) },
          { key: 'product', header: 'Product', cell: (m) => products[m.productId]?.name ?? '—' },
          { key: 'location', header: 'Warehouse', cell: (m) => locations[m.locationId]?.name ?? '—' },
          { key: 'why', header: 'Reason', cell: (m) => [m.reasonCode, m.note].filter(Boolean).join(' · ') || '—' },
          { key: 'quantity', header: 'Change', align: 'right', cell: (m) => <span className={`font-medium ${m.quantity < 0 ? 'text-bad' : 'text-ok'}`}>{signed(m.quantity)} {products[m.productId]?.unitCode}</span> },
        ]}
        empty={<EmptyState title={product || location || type || from || to ? 'No movements match' : 'No movements yet'}>{product || location || type || from || to ? 'Try other filters.' : 'Every change to stock is recorded here.'}</EmptyState>}
      />
      <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
    </>
  );
}
