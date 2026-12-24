/** Every business's support requests in one inbox: those waiting for a reply first, urgent ones on top. */
'use client';
import { usePlatform } from '@/components/platform/session';
import { useGet } from '@/components/platform/types';
import { KINDS, STATUS, Status, SupportRow } from '@/components/support/types';
import { Model } from '@/components/three/lazy';
import { ActiveFilters, Badge, DataTable, EmptyState, Notice, PageHeader, Pager, Panel, QuickFilters, SearchBox, Select, Toolbar, useUrlFilters } from '@/components/ui';
import { ago } from '@/lib/format';
import { useList } from '@/lib/records';

export default function PlatformSupportPage() {
  const { motion } = usePlatform();
  const F = useUrlFilters({ q: '', status: '', kind: '', tenantId: '' });
  const v = F.values;
  const list = useList<SupportRow>('/platform/support', v);
  const counts = useGet<Record<Status | 'urgent', number>>('/platform/support/summary').data;
  const tenant = list.rows?.find((r) => r.tenantId === v.tenantId)?.tenant;
  return (
    <div>
      <PageHeader title="Support" subtitle={counts?.open ? `${counts.open} waiting for a reply${counts.urgent ? `, ${counts.urgent} urgent` : ''}` : 'Requests from every business'} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search business, subject or number" />}>
          <div className="w-52">
            <Select aria-label="What it is about" value={v.kind} onChange={(e) => F.set({ kind: e.target.value })}>
              <option value="">Everything</option>
              {Object.entries(KINDS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </Select>
          </div>
        </Toolbar>
        <QuickFilters value={v.status} onChange={(status) => F.set({ status })} items={[{ value: '', label: 'All' }, ...Object.entries(STATUS.atlas).map(([value, x]) => ({ value, label: x.label, count: counts?.[value as Status] }))]} />
        <ActiveFilters items={v.tenantId ? [{ key: 'tenant', label: `Business: ${tenant ?? 'chosen'}`, onRemove: () => F.set({ tenantId: '' }) }] : []} onClear={() => F.set({ tenantId: '' })} />
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(r) => r.id}
          rowHref={(r) => `/platform/support/${r.id}`}
          columns={[
            { key: 'subject', header: 'Request', cell: (r) => <><span className="font-medium">{r.subject}</span>{r.urgent && r.status !== 'solved' && <span className="ml-2 align-middle"><Badge tone="bad">Urgent</Badge></span>}<span className="block text-xs text-muted">{r.number}. {KINDS[r.kind]}</span></> },
            { key: 'tenant', header: 'Business', cell: (r) => <>{r.tenant}<span className="block text-xs text-muted">{r.createdByName}</span></> },
            { key: 'last', header: 'Last message', className: 'whitespace-nowrap', cell: (r) => ago(r.lastMessageAt) },
            { key: 'status', header: 'Status', cell: (r) => <Badge tone={STATUS.atlas[r.status].tone}>{STATUS.atlas[r.status].label}</Badge> },
          ]}
          empty={Object.values(v).some(Boolean)
            ? <EmptyState title="No requests match">Try another search or fewer filters.</EmptyState>
            : <EmptyState art={<Model kind="parcel" show3d motion={motion} size={120} />} title="No requests yet">When a business writes to Atlas, it shows here.</EmptyState>}
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
    </div>
  );
}
