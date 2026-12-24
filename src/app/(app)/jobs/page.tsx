/** Jobs: real work that follows a process, and where each one stands. */
'use client';
import { AlertTriangle, CircleCheckBig, Clock, Plus, UserCheck, Workflow } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useLive, withQuery } from '@/components/command/data';
import { JobBadges } from '@/components/processes/job-parts';
import { JobRow, ProcessRow } from '@/components/processes/types';
import { Model } from '@/components/three/lazy';
import { Button, DataTable, EmptyState, Meter, Notice, PageHeader, Pager, Panel, QuickFilters, SearchBox, SearchSelect, StatCard, StatStrip, Toolbar, useUrlFilters } from '@/components/ui';
import { day } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';

export default function JobsPage() {
  const s = useSession();
  const router = useRouter();
  const F = useUrlFilters({ q: '', show: 'running', processId: '', processName: '' });
  const v = F.values;
  const show = v.show === 'all' ? '' : v.show;
  const list = useList<JobRow>('/process-runs', { q: v.q, show, processId: v.processId, branchId: s.branchId });
  const { data: n } = useLive<Record<'running' | 'late' | 'problem' | 'checking' | 'done30', number>>(withQuery('/process-runs/summary', { branchId: s.branchId }), 60);
  const canStart = s.can('processes.start');
  return (
    <div>
      <PageHeader title="Jobs" subtitle="Work that follows a process, and where each one stands" actions={canStart && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/jobs/new')}>Start a job</Button>} />
      <StatStrip>
        <StatCard label="Running" value={n?.running ?? '—'} hint="Right now" icon={<Workflow />} />
        <StatCard label="Late" value={n?.late ?? '—'} hint="Behind the plan" icon={<Clock />} tone={n?.late ? 'warn' : undefined} />
        <StatCard label="Problems" value={n?.problem ?? '—'} hint="Not solved yet" icon={<AlertTriangle />} tone={n?.problem ? 'bad' : undefined} />
        <StatCard label="Finished" value={n?.done30 ?? '—'} hint="Last 30 days" icon={<CircleCheckBig />} />
      </StatStrip>
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search name, number or record" />}>
          <div className="w-72 sm:w-56"><SearchSelect label="Process" hideLabel none="Every process" placeholder="Search processes" value={v.processId ? { id: v.processId, label: v.processName || 'Chosen process' } : null} onChange={(p) => F.set({ processId: p?.id ?? '', processName: p?.label ?? '' })} url={(q) => `/processes?q=${q}`} toOption={(p: ProcessRow) => ({ id: p.id, label: p.name, note: p.number })} /></div>
        </Toolbar>
        <QuickFilters value={v.show} onChange={(x) => F.set({ show: x })} items={[
          { value: 'running', label: 'Running', count: n?.running }, { value: 'late', label: 'Late', count: n?.late, tone: 'warn' }, { value: 'problem', label: 'Problems', count: n?.problem, tone: 'bad' },
          { value: 'checking', label: 'To check', count: n?.checking, tone: 'warn' }, { value: 'done', label: 'Done' }, { value: 'cancelled', label: 'Cancelled' }, { value: 'all', label: 'All' },
        ]} />
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(j) => j.id}
          rowHref={(j) => `/jobs/${j.id}`}
          columns={[
            { key: 'title', header: 'Job', cell: (j) => <><span className="font-medium">{j.title}</span><span className="block text-xs text-muted">{j.number} · {j.process}</span></> },
            { key: 'step', header: 'Now', cell: (j) => (j.step ? <span className="inline-flex items-center gap-1.5">{j.checking && <UserCheck aria-hidden className="h-3.5 w-3.5 text-warn" />}{j.step}</span> : '—') },
            { key: 'progress', header: 'Progress', cell: (j) => <div className="w-32 max-w-full"><Meter label="Steps" value={j.finished} of={j.steps} text={`${j.finished} of ${j.steps}`} /></div> },
            ...(s.branches.length > 1 && !s.branchId ? [{ key: 'branch', header: 'Branch', cell: (j: JobRow) => s.branches.find((b) => b.id === j.branchId)?.name ?? '—' }] : []),
            { key: 'due', header: 'Finish by', cell: (j) => (j.dueOn ? day(j.dueOn) : '—') },
            { key: 'status', header: 'Status', cell: (j) => <JobBadges job={j} /> },
          ]}
          empty={
            v.q || v.processId || !['running', 'all'].includes(v.show) ? (
              <EmptyState title="No jobs match" action={<Button variant="secondary" onClick={() => F.reset()}>Clear filters</Button>}>Try another search or filter.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="truck" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="Nothing running">{canStart ? 'Start a job from one of your processes.' : 'Jobs appear here once someone starts one.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
    </div>
  );
}
