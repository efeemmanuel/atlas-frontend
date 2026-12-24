/** Small parts jobs share: their badges, and the jobs of one record with a button to start another. */
'use client';
import { useRouter } from 'next/navigation';
import { Badge, Button } from '@/components/ui';
import { RelatedList } from '@/components/related-list';
import { useSession } from '@/lib/session';
import { JobRow, RecordType } from './types';

const STATUS = { running: 'Running', done: 'Done', cancelled: 'Cancelled' };
export function JobBadges({ job: j }: { job: Pick<JobRow, 'status' | 'late' | 'problem' | 'checking'> }) {
  return (
    <span className="flex flex-wrap gap-1 max-sm:justify-end">
      {j.problem && <Badge status="problem">Problem</Badge>}
      {j.late && <Badge status="late">Late</Badge>}
      {j.checking && <Badge status="checking">To check</Badge>}
      {!(j.problem || j.late || j.checking) && <Badge status={j.status}>{STATUS[j.status]}</Badge>}
    </span>
  );
}

/** The jobs about one order, shipment or transfer. Nothing for people who can't see jobs. */
export function RelatedJobs({ type, id, label, ended }: { type: RecordType; id: string; label: string; ended?: boolean }) {
  const s = useSession();
  const router = useRouter();
  if (!s.can('processes.view')) return null;
  const canStart = s.can('processes.start') && !ended;
  return (
    <RelatedList<JobRow>
      title="Jobs"
      action={canStart && <Button size="sm" variant="secondary" onClick={() => router.push(`/jobs/new?${new URLSearchParams({ type, record: id, label })}`)}>Start a job</Button>}
      path="/process-runs"
      filters={{ recordType: type, recordId: id }}
      empty={canStart ? 'Start a job to follow this step by step.' : 'Nothing follows this step by step.'}
      row={(j) => ({ href: `/jobs/${j.id}`, title: j.title, note: [j.number, j.process, j.step].filter(Boolean).join(' · '), badge: <JobBadges job={j} /> })}
    />
  );
}
