/** Stock adjustments: counts, damage, loss, found stock and opening stock. They take effect at once and are never edited. */
'use client';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AdjustmentDetail } from '@/components/stock/adjustment-detail';
import { AdjustmentForm, OpeningForm } from '@/components/stock/adjustment-forms';
import { Adjustment, Reason, TYPES } from '@/components/stock/adjustment-types';
import { locationsUrl, toPlace } from '@/components/stock/pickers';
import { Model } from '@/components/three/lazy';
import { Badge, Button, DataTable, EmptyState, Notice, Option, PageHeader, Pager, Panel, SearchSelect, Select } from '@/components/ui';
import { api } from '@/lib/api';
import { when } from '@/lib/format';
import { useList, useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';

export default function AdjustmentsPage() {
  const s = useSession();
  return <Adjustments key={s.branchId} />; // a new branch starts with clear filters
}

function Adjustments() {
  const s = useSession();
  const [type, setType] = useState('');
  const [location, setLocation] = useState<Option | null>(null);
  const [open, setOpen] = useState<Adjustment | 'new' | 'opening' | null>(null);
  const [reasons, setReasons] = useState<Reason[]>([]);
  const [reasonError, setReasonError] = useState('');
  const list = useList<Adjustment>('/stock-adjustments', { type, locationId: location?.id ?? '' });
  const seesLocations = s.can('locations.view');
  const locations = useRecords<{ id: string; name: string }>('/locations', seesLocations ? (list.rows ?? []).map((a) => a.locationId) : []);
  const canWrite = s.can('inventory.adjust') && seesLocations && s.can('products.view');
  useEffect(() => {
    api('/adjustment-reasons').then(setReasons, (e) => setReasonError(e.message));
  }, []);
  const reasonOf = (a: Adjustment) => reasons.find((r) => r.id === a.reasonId)?.name;
  const done = () => {
    setOpen(null);
    list.reload();
  };

  return (
    <div>
      <PageHeader
        title="Stock adjustments"
        subtitle="Counts, damage, losses and finds, newest first"
        actions={canWrite && <><Button variant="secondary" onClick={() => setOpen('opening')}>Opening stock</Button><Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen('new')}>Adjust stock</Button></>}
      />
      {(list.error || reasonError) && <div className="mb-4"><Notice>{list.error || reasonError}</Notice></div>}
      <Panel pad={false}>
        <div className="flex flex-wrap gap-3 border-b border-line p-4">
          {seesLocations && <div className="min-w-52 flex-1"><SearchSelect label="Location" hideLabel none="All locations" placeholder="All locations" value={location} onChange={setLocation} url={locationsUrl(s.branchId)} toOption={toPlace} /></div>}
          <div className="w-44">
            <Select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">All types</option>
              {Object.entries(TYPES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </Select>
          </div>
        </div>
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(a) => a.id}
          onRowClick={setOpen}
          columns={[
            { key: 'number', header: 'Adjustment', cell: (a) => <span className="font-medium">{a.number}</span> },
            { key: 'type', header: 'Type', cell: (a) => <Badge dot={false}>{TYPES[a.type]}</Badge> },
            ...(seesLocations ? [{ key: 'location', header: 'Location', cell: (a: Adjustment) => locations[a.locationId]?.name ?? '—' }] : []),
            { key: 'reason', header: 'Reason', cell: (a) => reasonOf(a) ?? '—' },
            { key: 'when', header: 'When', className: 'whitespace-nowrap', cell: (a) => when(a.createdAt, s.branding.timezone) },
          ]}
          empty={
            type || location ? (
              <EmptyState title="No adjustments match">Try other filters.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="warehouse" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="No adjustments yet">{canWrite ? 'Enter opening stock for a new location, or correct what a count found.' : 'Adjustments appear here once someone records them.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
      {open === 'new' && <AdjustmentForm reasons={reasons.filter((r) => r.isActive)} location={location} onClose={() => setOpen(null)} onDone={done} />}
      {open === 'opening' && <OpeningForm location={location} onClose={() => setOpen(null)} onDone={done} />}
      {open && typeof open === 'object' && <AdjustmentDetail key={open.id} adjustment={open} reason={reasonOf(open)} location={locations[open.locationId]?.name} onClose={() => setOpen(null)} />}
    </div>
  );
}
