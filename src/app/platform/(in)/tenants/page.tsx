/** Every business: search, filter, and open one. */
'use client';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { STATES } from '@/components/platform/inside-bar';
import { usePlatform } from '@/components/platform/session';
import { PackRequests } from '@/components/platform/pack-requests';
import { PackDots, StateBadge, TenantMark } from '@/components/platform/tenant-bits';
import { Pack, Plan, Tenant, useGet } from '@/components/platform/types';
import { Model } from '@/components/three/lazy';
import { ActiveFilters, Button, ChoiceChips, DataTable, EmptyState, FilterButton, FilterDrawer, FilterSection, Notice, PageHeader, Pager, Panel, QuickFilters, SearchBox, SortMenu, Toolbar, useUrlFilters } from '@/components/ui';
import { ago, num } from '@/lib/format';
import { useList } from '@/lib/records';

export default function TenantsPage() {
  const router = useRouter();
  const { motion, can } = usePlatform();
  const F = useUrlFilters({ q: '', status: '', packId: '', planId: '', sort: 'newest', limit: '20' });
  const v = F.values;
  const [panel, setPanel] = useState(false);
  const list = useList<Tenant>('/platform/tenants', { q: v.q, status: v.status, packId: v.packId, planId: v.planId, sort: v.sort }, Number(v.limit) || 20);
  const { data: packs } = useGet<Pack[]>('/platform/packs');
  const { data: plans } = useGet<Plan[]>('/platform/plans');
  const counts = useGet<Record<string, number>>('/platform/overview').data;
  const tags = [
    ...(v.packId ? [{ key: 'pack', label: `Pack: ${packs?.find((p) => p.id === v.packId)?.name ?? '…'}`, onRemove: () => F.set({ packId: '' }) }] : []),
    ...(v.planId ? [{ key: 'plan', label: `Plan: ${plans?.find((p) => p.id === v.planId)?.name ?? '…'}`, onRemove: () => F.set({ planId: '' }) }] : []),
  ];
  return (
    <div>
      <PageHeader title="Businesses" subtitle="Everyone on Atlas" actions={can('businesses.create') && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/platform/tenants/new')}>Bring in a business</Button>} />
      <PackRequests onDone={list.reload} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search business, person or email" />}>
          <FilterButton count={tags.length} onClick={() => setPanel(true)} />
          <SortMenu value={v.sort} onChange={(sort) => F.set({ sort })} options={[{ value: 'newest', label: 'Newest first' }, { value: 'name', label: 'Name A–Z' }, { value: 'activity', label: 'Last active' }]} />
        </Toolbar>
        <QuickFilters value={v.status} onChange={(status) => F.set({ status })} items={[{ value: '', label: 'All', count: counts?.total }, ...Object.entries(STATES).map(([value, label]) => ({ value, label, count: counts?.[value] }))]} />
        <ActiveFilters items={tags} onClear={() => F.set({ packId: '', planId: '' })} />
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(t) => t.id}
          rowHref={(t) => `/platform/tenants/${t.id}`}
          columns={[
            { key: 'name', header: 'Business', cell: (t) => <span className="flex items-center gap-3"><TenantMark tenant={t} /><span className="font-medium">{t.name}</span></span> },
            { key: 'packs', header: 'Sector packs', cell: (t) => <><PackDots packs={t.packs} />{t.modelNames.length > 0 && <span className="block text-xs font-normal text-muted">{t.modelNames.join(', ')}</span>}</> },
            { key: 'plan', header: 'Plan', cell: (t) => t.plan ?? '—' },
            { key: 'people', header: 'People', align: 'right', cell: (t) => num(t.people) },
            { key: 'active', header: 'Last active', className: 'whitespace-nowrap', cell: (t) => (t.lastActive ? ago(t.lastActive) : 'Never') },
            { key: 'state', header: 'State', cell: (t) => <StateBadge state={t.state} /> },
          ]}
          empty={
            v.q || v.status || tags.length ? (
              <EmptyState title="No businesses match" action={<Button variant="secondary" onClick={() => F.reset(['sort', 'limit'])}>Clear filters</Button>}>Try another search or fewer filters.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="warehouse" show3d motion={motion} size={120} />} title="No businesses yet">Bring in the first one to start.</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>
      <FilterDrawer open={panel} onClose={() => setPanel(false)} eyebrow="Businesses" values={v} defaults={F.defaults} onApply={(d) => F.set(d)}>
        {(d, set) => (
          <>
            <FilterSection title="Sector pack"><ChoiceChips label="Sector pack" value={d.packId} onChange={(packId) => set({ packId })} items={[{ value: '', label: 'Any pack' }, ...(packs ?? []).map((p) => ({ value: p.id, label: p.name }))]} /></FilterSection>
            <FilterSection title="Plan"><ChoiceChips label="Plan" value={d.planId} onChange={(planId) => set({ planId })} items={[{ value: '', label: 'Any plan' }, ...(plans ?? []).map((p) => ({ value: p.id, label: p.name }))]} /></FilterSection>
          </>
        )}
      </FilterDrawer>
    </div>
  );
}
