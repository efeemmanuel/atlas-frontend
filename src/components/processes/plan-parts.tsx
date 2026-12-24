/** Small parts processes under way share: their badges, and those of one record with a button to start another. */
'use client';
import { useRouter } from 'next/navigation';
import { Badge, Button } from '@/components/ui';
import { RelatedList } from '@/components/related-list';
import { useSession } from '@/lib/session';
import { PlanRow, RecordType } from './types';

export const STATUS = { planned: 'Draft', running: 'Open', done: 'Closed', cancelled: 'Cancelled' };
export function PlanBadges({ plan: j }: { plan: Pick<PlanRow, 'status' | 'late' | 'problem' | 'checking' | 'toCount' | 'toApprove'> }) {
  return (
    <span className="flex flex-wrap gap-1 max-sm:justify-end">
      {j.problem && <Badge status="problem">Problem</Badge>}
      {j.late && <Badge status="late">Late</Badge>}
      {j.checking && <Badge status="checking">To check</Badge>}
      {j.toCount && <Badge status="checking">To count</Badge>}
      {j.toApprove && <Badge status="checking">To approve</Badge>}
      {!(j.problem || j.late || j.checking || j.toCount || j.toApprove) && <Badge status={j.status}>{STATUS[j.status]}</Badge>}
    </span>
  );
}

/** The plans about one order, shipment or transfer. Nothing for people who can't see plans. */
export function RelatedPlans({ type, id, label, ended }: { type: RecordType; id: string; label: string; ended?: boolean }) {
  const s = useSession();
  const router = useRouter();
  if (!s.moduleOn('plans') || !s.can('processes.view')) return null;
  const canStart = s.can('processes.start') && !ended;
  return (
    <RelatedList<PlanRow>
      title="Processes"
      action={canStart && <Button size="sm" variant="secondary" onClick={() => router.push(`/plans/new?${new URLSearchParams({ type, record: id, label })}`)}>New process</Button>}
      path="/process-runs"
      filters={{ recordType: type, recordId: id }}
      empty={canStart ? 'Start a process to follow this step by step.' : 'Nothing follows this step by step.'}
      row={(j) => ({ href: `/plans/${j.id}`, title: j.title, note: [j.number, j.process, j.step].filter(Boolean).join(' · '), badge: <PlanBadges plan={j} /> })}
    />
  );
}
