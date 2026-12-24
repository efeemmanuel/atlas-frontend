/** Who reports to whom, as a tree whose branches open and close. */
'use client';
import { ChevronDown, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Avatar, Badge, Button, EmptyState, Notice, Panel, Skeleton } from '@/components/ui';
import { Away } from './types';
import { useWorkplace } from './workplace';

interface Node { id: string; name: string; jobTitle: string | null; department: string | null; managerId: string | null; away: Away | null }

export function OrgChart() {
  const w = useWorkplace();
  const { data, error } = useGet<Node[]>(`${w.api}/chart`);
  const [shut, setShut] = useState<Set<string>>(new Set());
  const under = useMemo(() => {
    const m = new Map<string, Node[]>();
    for (const p of data ?? []) if (p.managerId) m.set(p.managerId, [...(m.get(p.managerId) ?? []), p]);
    return m;
  }, [data]);
  if (error) return <Notice>{error}</Notice>;
  if (!data) return <Panel><div className="space-y-3">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div></Panel>;
  const tops = data.filter((p) => !p.managerId && under.has(p.id)), alone = data.filter((p) => !p.managerId && !under.has(p.id));
  const toggle = (id: string) => setShut((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });

  const branch = (p: Node) => {
    const kids = under.get(p.id) ?? [], open = !shut.has(p.id);
    return (
      <li key={p.id} className="relative">
        <div className="flex items-center gap-1.5">
          {kids.length ? (
            <button type="button" onClick={() => toggle(p.id)} aria-expanded={open} aria-label={`${open ? 'Close' : 'Open'} the people under ${p.name}`} className="shrink-0 rounded-ctl p-1 text-muted outline-none hover:bg-surface-2 hover:text-fg focus-visible:ring-2 focus-visible:ring-brand">{open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</button>
          ) : <span aria-hidden className="w-6 shrink-0" />}
          <Card p={p} count={kids.length} />
        </div>
        {kids.length > 0 && open && <ul className="ml-3 space-y-2 border-l border-line pl-4 pt-2 sm:ml-3 sm:pl-8">{kids.map(branch)}</ul>}
      </li>
    );
  };
  return (
    <div className="space-y-5">
      <Panel title="Who reports to whom" action={under.size > 0 && <Button size="sm" variant="ghost" onClick={() => setShut(shut.size ? new Set() : new Set(under.keys()))}>{shut.size ? 'Open all' : 'Close all'}</Button>}>
        {tops.length ? <ul className="space-y-4">{tops.map(branch)}</ul> : <EmptyState title="Nobody has a line manager yet">Open a person and choose who they report to. The chart draws itself.</EmptyState>}
      </Panel>
      {alone.length > 0 && <Panel title={`Not linked to anyone yet (${alone.length})`}><ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{alone.map((p) => <li key={p.id}><Card p={p} count={0} /></li>)}</ul></Panel>}
    </div>
  );
}

function Card({ p, count }: { p: Node; count: number }) {
  const w = useWorkplace();
  return (
    <Link href={`${w.home}/staff/people/${p.id}`} className="flex min-w-0 max-w-md flex-1 items-center gap-3 rounded-ctl border border-line bg-surface px-3 py-2 outline-none transition hover:border-brand focus-visible:ring-2 focus-visible:ring-brand">
      <Avatar name={p.name} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-fg">{p.name}</span>
        <span className="block truncate text-xs text-muted">{[p.jobTitle, p.department].filter(Boolean).join(' · ') || 'No job title yet'}</span>
      </span>
      {p.away && <Badge tone="warn">Away</Badge>}
      {count > 0 && <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-xs tabular-nums text-muted" title={`${count} directly under them`}>{count}</span>}
    </Link>
  );
}
