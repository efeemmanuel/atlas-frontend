/** One product, or one batch of it: its own sum, the records behind each part, and its batches or its journey. */
'use client';
import { useState } from 'react';
import { ExportMenu } from '@/components/exports/export-button';
import { useGet } from '@/components/platform/types';
import { Badge, DataTable, EmptyState, Fact, Facts, Notice, Pager, Panel, RecordPage, SearchBox, TextLink, Toolbar, useUrlFilters } from '@/components/ui';
import { day, num } from '@/lib/format';
import { useList, useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';
import { BatchJourney } from './journey';
import { Losses } from './losses';
import { MatchBadge } from './matching-page';
import { RecordsPanel } from './records';
import { daysOf, queryOf, SumPanel, When } from './sum';
import { BatchRow, Part, Summary } from './types';

function useItem(key: 'productId' | 'batchId', id: string) {
  const s = useSession();
  const F = useUrlFilters({ locationId: '', period: '', from: '', to: '' });
  const v = F.values;
  const filters = { branchId: s.branchId ?? '', locationId: v.locationId, ...daysOf(v), [key]: id };
  const { data, error } = useGet<Summary>(`/matching/summary?${queryOf(filters)}`);
  // What was opened stays on the page while another period loads.
  const [last, setLast] = useState<Summary>();
  if (data && data !== last) setLast(data);
  const [picked, setPart] = useState<Part>();
  const part = picked ?? (last?.sum.missing ? 'missing' : 'warehouses');
  const place = useRecords<{ id: string; name: string }>('/locations', v.locationId && s.can('locations.view') ? [v.locationId] : [])[v.locationId];
  const only = v.locationId && <Notice tone="info">Only {place?.name ?? 'one warehouse'}. <button className="font-semibold underline underline-offset-2" onClick={() => F.set({ locationId: '' })}>Show every warehouse</button></Notice>;
  return { s, F, v, filters, data: last, fresh: data, error, part, setPart, only, keep: queryOf(v) };
}

export function ProductMatchPage({ id }: { id: string }) {
  const x = useItem('productId', id);
  const { s, data } = x;
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(10);
  const batches = useList<BatchRow>('/matching/batches', { ...x.filters, q }, limit);
  const p = data?.product;
  return (
    <RecordPage
      wide back={{ href: '/goods-matching', label: 'Goods matching' }} title={p?.name ?? 'Product'} subtitle={p?.sku} error={x.error} loading={!data}
      badge={data && <MatchBadge r={data.sum} />} actions={s.can('chain.export') && (batches.total > 0 || q) && <ExportMenu path="/matching/file" filters={x.filters} count={batches.total} />}
    >
      {data && p && (
        <div>
          <When value={x.v} onChange={(w) => x.F.set({ period: w.period, from: w.from, to: w.to })} />
          {x.only && <div className="mb-4">{x.only}</div>}
          <SumPanel sum={x.fresh?.sum} unit={p.unitCode} picked={x.part} onPick={x.setPart} />
          <RecordsPanel key={x.part} part={x.part} filters={x.filters} stages={data.stages} batches />
          {(batches.total > 0 || q) && (
            <Panel pad={false} title="Batch by batch" className="mb-4">
              <Toolbar search={<SearchBox value={q} onChange={setQ} placeholder="Search batch number" />} />
              <DataTable
                rows={batches.rows} loading={batches.loading} rowKey={(b) => b.batchId} rowHref={(b) => `/goods-matching/batches/${b.batchId}${x.keep && `?${x.keep}`}`}
                columns={[
                  { key: 'batch', header: 'Batch', cell: (b) => <>{b.batchNumber}{b.expiresAt && <span className="block text-xs font-normal text-muted">Expires {day(b.expiresAt)}</span>}</> },
                  { key: 'total', header: 'To account for', align: 'right', cell: (b) => num(b.total) },
                  { key: 'warehouses', header: 'Warehouses', align: 'right', cell: (b) => num(b.warehouses) },
                  { key: 'road', header: 'Road', align: 'right', cell: (b) => num(b.road) },
                  { key: 'delivered', header: 'Delivered', align: 'right', cell: (b) => num(b.delivered) },
                  ...(data.sum.used ? [{ key: 'used', header: 'Used', align: 'right' as const, cell: (b: BatchRow) => num(b.used) }] : []),
                  { key: 'missing', header: 'Missing', align: 'right', cell: (b) => <span className={b.missing ? 'font-semibold text-bad' : 'text-muted'}>{num(b.missing)}</span> },
                  { key: 'status', header: 'Status', cell: (b) => <MatchBadge r={b} /> },
                ]}
                empty={<EmptyState title="No batches match">Try another number.</EmptyState>}
              />
              <Pager page={batches.page} limit={batches.limit} total={batches.total} onChange={batches.setPage} onLimit={setLimit} />
            </Panel>
          )}
          <Losses data={data} unit={p.unitCode} />
        </div>
      )}
    </RecordPage>
  );
}

export function BatchMatchPage({ id }: { id: string }) {
  const x = useItem('batchId', id);
  const { data } = x;
  const b = data?.batch;
  return (
    <RecordPage
      back={{ href: b ? `/goods-matching/products/${b.productId}` : '/goods-matching', label: b?.product ?? 'Goods matching' }} title={b ? `Batch ${b.batchNumber}` : 'Batch'} subtitle={b?.product} error={x.error} loading={!data}
      badge={data && b && <><MatchBadge r={data.sum} />{b.status === 'recalled' && <Badge status="recalled">Recalled</Badge>}</>}
      side={b && (
        <>
          <BatchJourney id={id} unit={b.unitCode} />
          <Panel title="Details">
            <Facts>
              <Fact label="Product"><TextLink href={`/goods-matching/products/${b.productId}`}>{b.product}</TextLink></Fact>
              <Fact label="Made on">{b.manufacturedAt && day(b.manufacturedAt)}</Fact>
              <Fact label="Expires on">{b.expiresAt && day(b.expiresAt)}</Fact>
              <Fact label="Recalled because">{b.recallReason}</Fact>
            </Facts>
          </Panel>
        </>
      )}
    >
      {data && b && (
        <div>
          <When value={x.v} onChange={(w) => x.F.set({ period: w.period, from: w.from, to: w.to })} />
          {x.only && <div className="mb-4">{x.only}</div>}
          <SumPanel sum={x.fresh?.sum} unit={b.unitCode} picked={x.part} onPick={x.setPart} />
          <RecordsPanel key={x.part} part={x.part} filters={x.filters} stages={data.stages} />
        </div>
      )}
    </RecordPage>
  );
}
