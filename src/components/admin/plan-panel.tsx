/** Settings, Plan: what the business has from Atlas, and how much of it is used. Only the Atlas team changes it. */
'use client';
import { useGet } from '@/components/platform/types';
import { Meter, Notice, Panel, Skeleton, TextLink } from '@/components/ui';
import { num } from '@/lib/format';
import { useSession } from '@/lib/session';

interface Plan { plan: string | null; maxUsers: number | null; maxBranches: number | null; maxQuestions: number | null; users: number; branches: number }

export function PlanPanel() {
  const s = useSession();
  const { data: p, error } = useGet<Plan>('/settings/plan');
  if (error) return <Notice>{error}</Notice>;
  if (!p) return <Panel title="Your plan"><Skeleton className="h-24 w-full" /></Panel>;
  const line = (label: string, used: number, max: number | null) =>
    max === null ? <p className="flex justify-between text-sm"><span className="text-muted">{label}</span><span className="tabular-nums text-fg">{num(used)}, no limit</span></p> : <Meter label={label} value={used} of={max} text={`${num(used)} of ${num(max)}`} />;
  return (
    <Panel title="Your plan">
      <div className="space-y-4">
        <p className="text-lg font-semibold text-fg">{p.plan ?? 'No plan yet'}</p>
        {line('People who sign in', p.users, p.maxUsers)}
        {line('Branches', p.branches, p.maxBranches)}
        <p className="flex justify-between text-sm"><span className="text-muted">AI questions a month</span><span className="tabular-nums text-fg">{p.maxQuestions === null ? 'No limit' : `Up to ${num(p.maxQuestions)}`}</span></p>
        <p className="text-sm text-muted">Need more? {s.can('support.use') ? <TextLink href="/support">Write to Atlas support</TextLink> : 'Write to Atlas support'}.</p>
      </div>
    </Panel>
  );
}
