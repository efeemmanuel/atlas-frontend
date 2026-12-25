/** Transfers: stock moving between the business's own locations, newest first. */
'use client';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ExportButton } from '@/components/exports/export-button';
import { locationsUrl, startAt, toPlace } from '@/components/stock/pickers';
import { STATUSES, Transfer, useCanWriteTransfers } from '@/components/transfers/types';
import { Model } from '@/components/three/lazy';
import { Badge, Button, DataTable, EmptyState, Notice, Option, PageHeader, Pager, Panel, SearchSelect, Select, Tabs } from '@/components/ui';
import { day, words } from '@/lib/format';
import { useList, useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';

export default function TransfersPage() {
  const s = useSession();
  const router = useRouter();
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState<Option | null>(null);
  const [to, setTo] = useState<Option | null>(null);
  const [direction, setDirection] = useState('');
  const filters = { status, sourceLocationId: from?.id ?? '', destinationLocationId: to?.id ?? '', direction };
  const list = useList<Transfer>('/transfers', filters);
  const seesLocations = s.can('locations.view');
  const locations = useRecords<{ id: string; name: string }>('/locations', seesLocations ? (list.rows ?? []).flatMap((t) => [t.sourceLocationId, t.destinationLocationId]) : []);
  const canWrite = useCanWriteTransfers();
  // Incoming and outgoing only mean something to people who work in some of the branches.
  const limited = !s.canEverywhere('transfers.view');

  return (
    <div>
      <PageHeader title="Transfers" subtitle="Stock moving between your own warehouses" actions={<><ExportButton list="transfers" filters={filters} count={list.total} />{canWrite && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push(`/transfers/new${startAt(from)}`)}>New transfer</Button>}</>} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <div className="px-4 pt-2"><Tabs value={status} onChange={setStatus} items={[{ value: '', label: 'All' }, ...STATUSES.map((k) => ({ value: k as string, label: words(k) }))]} /></div>
        {(seesLocations || limited) && (
          <div className="flex flex-wrap gap-3 border-b border-line p-4">
            {seesLocations && <div className="min-w-52 flex-1 sm:max-w-72"><SearchSelect label="From" hideLabel none="From any warehouse" placeholder="Search warehouses" value={from} onChange={setFrom} url={locationsUrl('')} toOption={toPlace} /></div>}
            {seesLocations && <div className="min-w-52 flex-1 sm:max-w-72"><SearchSelect label="To" hideLabel none="To any warehouse" placeholder="Search warehouses" value={to} onChange={setTo} url={locationsUrl('')} toOption={toPlace} /></div>}
            {limited && (
              <div className="w-44">
                <Select aria-label="Direction" value={direction} onChange={(e) => setDirection(e.target.value)}>
                  <option value="">In and out</option>
                  <option value="incoming">Coming in</option>
                  <option value="outgoing">Going out</option>
                </Select>
              </div>
            )}
          </div>
        )}
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(t) => t.id}
          rowHref={(t) => `/transfers/${t.id}`}
          columns={[
            { key: 'number', header: 'Transfer', cell: (t) => <span className="whitespace-nowrap font-medium">{t.number}</span> },
            ...(seesLocations
              ? [
                  { key: 'from', header: 'From', cell: (t: Transfer) => locations[t.sourceLocationId]?.name ?? '—' },
                  { key: 'to', header: 'To', cell: (t: Transfer) => locations[t.destinationLocationId]?.name ?? '—' },
                ]
              : []),
            { key: 'arrives', header: 'Expected', className: 'whitespace-nowrap', cell: (t) => (t.expectedArrivalAt ? day(t.expectedArrivalAt) : '—') },
            { key: 'status', header: 'Status', cell: (t) => <Badge status={t.status}>{words(t.status)}</Badge> },
          ]}
          empty={
            status || from || to || direction ? (
              <EmptyState title="No transfers match">Try other filters.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="truck" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="No transfers yet">{canWrite ? 'Move stock from one of your warehouses to another.' : 'Transfers appear here once someone plans one.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
    </div>
  );
}
