/** Processes: how each kind of work should go. */
'use client';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { PlanTabs } from '@/components/processes/plan-tabs';
import { ProcessRow } from '@/components/processes/types';
import { Model } from '@/components/three/lazy';
import { Badge, Button, DataTable, EmptyState, Notice, PageHeader, Pager, Panel, QuickFilters, SearchBox, Toolbar, useUrlFilters } from '@/components/ui';
import { ago, num } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';

export default function ProcessesPage() {
  const s = useSession();
  const router = useRouter();
  const F = useUrlFilters({ q: '', show: '' });
  const list = useList<ProcessRow>('/processes', { q: F.values.q, show: F.values.show });
  const canManage = s.can('processes.manage');
  return (
    <div>
      <PageHeader title="Processes" subtitle="How each kind of work should go, step by step" actions={canManage && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/processes/new')}>New template</Button>} />
      <PlanTabs at="processes" />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={F.values.q} onChange={(q) => F.set({ q })} placeholder="Search templates" />} />
        <QuickFilters value={F.values.show} onChange={(show) => F.set({ show })} items={[{ value: '', label: 'All' }, { value: 'ready', label: 'In use' }, { value: 'waiting', label: 'Waiting for approval', tone: 'warn' }, { value: 'off', label: 'Off' }]} />
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(p) => p.id}
          rowHref={(p) => `/processes/${p.id}`}
          columns={[
            { key: 'name', header: 'Template', cell: (p) => <><span className="font-medium">{p.name}</span><span className="block text-xs text-muted">{p.number}{p.version && ` · version ${p.version}`}</span></> },
            { key: 'steps', header: 'Steps', align: 'right', cell: (p) => num(p.steps) },
            { key: 'running', header: 'Open now', align: 'right', cell: (p) => num(p.running) },
            { key: 'updated', header: 'Last changed', cell: (p) => ago(p.updatedAt) },
            { key: 'status', header: 'Status', cell: (p) => <span className="flex flex-wrap gap-1 max-sm:justify-end">{!p.isActive ? <Badge tone="neutral">Off</Badge> : p.version && <Badge tone="ok">In use</Badge>}{p.waiting && <Badge tone="warn">Waiting for approval</Badge>}</span> },
          ]}
          empty={
            F.values.q || F.values.show ? (
              <EmptyState title="No templates match" action={<Button variant="secondary" onClick={() => F.reset()}>Clear filters</Button>}>Try another search.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="parcel" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="No templates yet">{canManage ? 'Start from a ready-made one, or write your own steps.' : 'Templates appear here once someone writes one.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
    </div>
  );
}
