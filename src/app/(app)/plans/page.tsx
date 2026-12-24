/** Processes: goods and work from beginning to end, and where each one stands, as a list or side by side in time. */
'use client';
import { AlertTriangle, CircleCheckBig, Clock, Plus, UserCheck, Workflow } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useLive, withQuery } from '@/components/command/data';
import { ExportButton } from '@/components/exports/export-button';
import { PlanBadges } from '@/components/processes/plan-parts';
import { PlanTabs } from '@/components/processes/plan-tabs';
import { PlanTimeline } from '@/components/processes/timeline';
import { PlanRow, ProcessRow } from '@/components/processes/types';
import { Model } from '@/components/three/lazy';
import { Button, DataTable, EmptyState, Meter, Notice, PageHeader, Pager, Panel, QuickFilters, SearchBox, SearchSelect, Segmented, StatCard, StatStrip, Toolbar, useUrlFilters } from '@/components/ui';
import { day } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';

export default function JobsPage() {
  const s = useSession();
  const router = useRouter();
  const F = useUrlFilters({ q: '', show: 'open', view: 'list', processId: '', processName: '' });
  const v = F.values;
  const show = v.show === 'all' ? '' : v.show;
  const filters = { q: v.q, show, processId: v.processId, branchId: s.branchId };
  const timeline = v.view === 'timeline';
  const list = useList<PlanRow>('/process-runs', filters, timeline ? 50 : 20);
  const { data: n } = useLive<Record<'planned' | 'running' | 'late' | 'problem' | 'checking' | 'toCount' | 'toApprove' | 'done30', number>>(withQuery('/process-runs/summary', { branchId: s.branchId }), 60);
  const canStart = s.can('processes.start');
  return (
    <div>
      <PageHeader title="Processes" subtitle="Your goods from the day they come in to the day they leave, and how far each one is" actions={<><ExportButton list="plans" filters={filters} count={list.total} /><ExportButton list="process-counts" label="Counts and gaps" filters={filters} />{canStart && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/plans/new')}>New process</Button>}</>} />
      <PlanTabs at="plans" />
      <StatStrip>
        <StatCard label="Open" value={n?.running ?? '—'} hint={n?.planned ? `${n.planned} in draft` : 'Right now'} icon={<Workflow />} />
        <StatCard label="Late" about="Open processes past their finish day, or with a step that should have been done by now." value={n?.late ?? '—'} hint="Behind time" icon={<Clock />} tone={n?.late ? 'warn' : undefined} />
        <StatCard label="Problems" about="Open processes where somebody reported a problem at a step." value={n?.problem ?? '—'} hint="Not solved yet" icon={<AlertTriangle />} tone={n?.problem ? 'bad' : undefined} />
        <StatCard label="Closed" value={n?.done30 ?? '—'} hint="Last 30 days" icon={<CircleCheckBig />} />
      </StatStrip>
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search name, number or record" />}>
          <div className="w-72 sm:w-56"><SearchSelect label="Template" hideLabel none="Every template" placeholder="Search templates" value={v.processId ? { id: v.processId, label: v.processName || 'Chosen template' } : null} onChange={(p) => F.set({ processId: p?.id ?? '', processName: p?.label ?? '' })} url={(q) => `/processes?q=${q}`} toOption={(p: ProcessRow) => ({ id: p.id, label: p.name, note: p.number })} /></div>
          <Segmented label="Show as" value={v.view} onChange={(view) => F.set({ view })} items={[{ value: 'list', label: 'List' }, { value: 'timeline', label: 'Timeline' }]} />
        </Toolbar>
        <QuickFilters value={v.show} onChange={(x) => F.set({ show: x })} items={[
          { value: 'open', label: 'Now', count: n && n.planned + n.running }, { value: 'planned', label: 'Draft', count: n?.planned }, { value: 'running', label: 'Open', count: n?.running }, { value: 'to_count', label: 'To count', count: n?.toCount, tone: 'warn' }, { value: 'to_approve', label: 'To approve', count: n?.toApprove, tone: 'warn' },
          { value: 'checking', label: 'To check', count: n?.checking, tone: 'warn' }, { value: 'late', label: 'Late', count: n?.late, tone: 'warn' }, { value: 'problem', label: 'Problems', count: n?.problem, tone: 'bad' }, { value: 'done', label: 'Closed' }, { value: 'cancelled', label: 'Cancelled' }, { value: 'all', label: 'All' },
        ]} />
        {timeline && list.rows?.length ? <PlanTimeline rows={list.rows} /> : <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(j) => j.id}
          rowHref={(j) => `/plans/${j.id}`}
          columns={[
            { key: 'title', header: 'Process', cell: (j) => <><span className="font-medium">{j.title}</span><span className="block text-xs text-muted">{j.number} · {j.process}</span></> },
            { key: 'step', header: 'Now', cell: (j) => (j.step ? <span className="inline-flex items-center gap-1.5">{j.checking && <UserCheck aria-hidden className="h-3.5 w-3.5 text-warn" />}{j.step}</span> : '—') },
            { key: 'progress', header: 'Progress', cell: (j) => <div className="w-32 max-w-full"><Meter label="Steps" value={j.finished} of={j.steps} text={`${j.finished} of ${j.steps}`} /></div> },
            ...(s.branches.length > 1 && !s.branchId ? [{ key: 'branch', header: 'Branch', cell: (j: PlanRow) => s.branches.find((b) => b.id === j.branchId)?.name ?? '—' }] : []),
            { key: 'due', header: 'When', cell: (j) => <>{day(j.startsOn)}<span className="block text-xs text-muted">{j.dueOn ? `finish by ${day(j.dueOn)}` : j.endsOn ? `about ${day(j.endsOn)}` : 'no end set'}</span></> },
            { key: 'status', header: 'Status', cell: (j) => <PlanBadges plan={j} /> },
          ]}
          empty={
            v.q || v.processId || !['open', 'all'].includes(v.show) ? (
              <EmptyState title="No processes match" action={<Button variant="secondary" onClick={() => F.reset(['view'])}>Clear filters</Button>}>Try another search or filter.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="truck" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="Nothing open" action={canStart && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/plans/new')}>New process</Button>}>{canStart ? 'Start your first process: goods come in, are counted, and go out.' : 'Processes appear here once someone starts one.'}</EmptyState>
            )
          }
        />}
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
    </div>
  );
}
