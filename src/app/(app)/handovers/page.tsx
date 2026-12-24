/** Handovers: steps where two people count the goods separately, starting with the ones waiting for this user. */
'use client';
import { useState } from 'react';
import { Handover, STAGES } from '@/components/handovers/types';
import { Model } from '@/components/three/lazy';
import { Badge, DataTable, EmptyState, Notice, PageHeader, Pager, Panel, Select, Tabs } from '@/components/ui';
import { when, words } from '@/lib/format';
import { useList, useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';

type Tab = 'mine' | '' | 'awaiting_check' | 'recount' | 'needs_supervisor' | 'confirmed' | 'cancelled';

export default function HandoversPage() {
  const s = useSession();
  const [tab, setTab] = useState<Tab>('mine');
  const [stage, setStage] = useState('');
  const mine = tab === 'mine';
  // The API picks out "waiting for me" within one page, so ask for its largest page.
  const list = useList<Handover>('/handovers', { stage, ...(mine ? { mine: 'true' } : { status: tab }) }, mine ? 200 : 20);
  const locations = useRecords<{ id: string; name: string }>('/locations', s.can('locations.view') ? (list.rows ?? []).map((h) => h.locationId) : []);
  const products = useRecords<{ id: string; name: string }>('/products', s.can('products.view') ? (list.rows ?? []).map((h) => h.lines[0]?.productId) : []);
  const { checks } = s.branding;
  const anyOn = Object.values(checks).some(Boolean);
  const goods = (h: Handover) => {
    const first = products[h.lines[0]?.productId ?? '']?.name ?? h.lines[0]?.description;
    const more = h.lines.length - 1;
    return first ? `${first}${more ? ` and ${more} more` : ''}` : `${h.lines.length} ${more ? 'products' : 'product'}`;
  };

  return (
    <div>
      <PageHeader title="Handovers" subtitle="Two people count the goods separately. Stock moves only when both counts agree." />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <div className="px-4 pt-2">
          <Tabs value={tab} onChange={setTab} items={[{ value: 'mine', label: 'Waiting for me' }, { value: '', label: 'All' }, { value: 'awaiting_check', label: 'Awaiting check' }, { value: 'recount', label: 'Recount' }, ...(s.branding.counting.supervisor ? [{ value: 'needs_supervisor' as const, label: 'For a supervisor' }] : []), { value: 'confirmed', label: 'Confirmed' }, { value: 'cancelled', label: 'Cancelled' }]} />
        </div>
        <div className="border-b border-line p-4">
          <div className="w-56">
            <Select aria-label="Step" value={stage} onChange={(e) => setStage(e.target.value)}>
              <option value="">Every step</option>
              {Object.entries(STAGES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </Select>
          </div>
        </div>
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(h) => h.id}
          rowHref={(h) => `/handovers/${h.id}`}
          columns={[
            { key: 'number', header: 'Handover', cell: (h) => <><span className="font-medium">{h.number}</span><span className="block text-xs text-muted">{STAGES[h.stage]}</span></> },
            { key: 'goods', header: 'Goods', cell: goods },
            { key: 'where', header: 'Where', cell: (h) => (h.locationId && locations[h.locationId]?.name) || '—' },
            { key: 'who', header: 'First count', cell: (h) => <>{h.makerId === s.user.id ? 'You' : (h.makerName ?? 'A colleague')}<span className="block whitespace-nowrap text-xs text-muted">{when(h.createdAt, s.branding.timezone)}</span></> },
            { key: 'status', header: 'Status', cell: (h) => <Badge status={h.status}>{words(h.status)}</Badge> },
          ]}
          empty={
            !anyOn && !stage && (mine || !tab) ? (
              <EmptyState art={<Model kind="parcel" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="No step needs two counts">{s.can('settings.manage') ? 'Choose which steps need a second person under Settings, Counting.' : 'An administrator can switch this on in Settings.'}</EmptyState>
            ) : mine ? (
              <EmptyState title="Nothing is waiting for you">Handovers show here when it is your turn to count.</EmptyState>
            ) : tab || stage ? (
              <EmptyState title="No handovers match">Try other filters.</EmptyState>
            ) : (
              <EmptyState title="No handovers yet">They start when someone counts goods on a transfer, a shipment or a production record.</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
    </div>
  );
}
