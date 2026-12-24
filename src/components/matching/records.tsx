/** The records behind one part of the sum: when, how many, where, who and why, each with a link to its page. */
'use client';
import { useState } from 'react';
import { DataTable, EmptyState, Notice, Pager, Panel, QuickFilters, TextLink } from '@/components/ui';
import { num, when } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';
import { PART_WORDS } from './sum';
import { docHref, MatchRecord, Part, Stage, STAGE_WORDS, Summary } from './types';

export function RecordsPanel({ part, filters, stages, batches }: { part: Part; filters: Record<string, string>; stages?: Summary['stages']; /** Show which batch: not on a batch's own page. */ batches?: boolean }) {
  const s = useSession();
  const [stage, setStage] = useState<Stage | ''>('');
  const [limit, setLimit] = useState(10);
  const split = (stages ?? []).filter((x) => x.kind === part);
  const list = useList<MatchRecord>('/matching/records', { ...filters, kind: part, stage: split.some((x) => x.stage === stage) ? stage : '' }, limit);
  const stood = part === 'warehouses';
  return (
    <Panel pad={false} title={PART_WORDS[part]} className="mb-4">
      {split.length > 1 && <QuickFilters value={stage} onChange={(v) => setStage(v as Stage | '')} items={[{ value: '', label: 'All' }, ...split.map((x) => ({ value: x.stage, label: STAGE_WORDS[x.stage], count: x.quantity }))]} />}
      {list.error && <div className="px-5 pb-4"><Notice>{list.error}</Notice></div>}
      <DataTable
        rows={list.rows} loading={list.loading} rowKey={(r) => `${r.docId ?? r.location}${r.batchId}${r.stage}${r.kind}${r.quantity}${r.at}`}
        columns={[
          ...(stood
            ? [{ key: 'place', header: 'Warehouse', cell: (r: MatchRecord) => r.location ?? '—' }]
            : [
              { key: 'record', header: 'Record', cell: (r: MatchRecord) => { const href = docHref(s, r.docType, r.docId); return <>{href && r.docNumber ? <TextLink href={href}>{r.docNumber}</TextLink> : (r.docNumber ?? '—')}<span className="mt-0.5 block text-xs font-normal text-muted">{r.at && when(r.at, s.branding.timezone)}</span></>; } },
              { key: 'where', header: 'Where', cell: (r: MatchRecord) => <>{r.stage && STAGE_WORDS[r.stage]}<span className="block text-xs text-muted">{r.location}</span></> },
            ]),
          ...(batches ? [{ key: 'batch', header: 'Batch', cell: (r: MatchRecord) => (r.batchId ? <TextLink href={`/goods-matching/batches/${r.batchId}`}>{r.batchNumber}</TextLink> : '—') }] : []),
          ...(stood ? [] : [{ key: 'who', header: 'Who', cell: (r: MatchRecord) => <span className="block max-w-xs whitespace-normal">{[r.by, r.driver && `driver ${r.driver}`].filter(Boolean).join(', ') || '—'}{r.reason && <span className="block text-xs text-muted">{r.reason}</span>}</span> }]),
          { key: 'quantity', header: 'Quantity', align: 'right' as const, cell: (r: MatchRecord) => <span className={`font-medium ${part === 'missing' ? 'text-bad' : part === 'damaged' ? 'text-warn' : ''}`}>{num(r.quantity)} {r.unitCode}</span> },
        ]}
        empty={<EmptyState title={part === 'missing' ? 'Nothing is missing' : `Nothing under "${PART_WORDS[part]}"`}>{part === 'missing' ? 'Every unit in this period is accounted for.' : 'Try another period, or another part of the sum above.'}</EmptyState>}
      />
      <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={setLimit} />
    </Panel>
  );
}
