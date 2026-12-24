'use client';
import { useRouter } from 'next/navigation';
import { JobStart } from '@/components/processes/job-start';
import { PageNotFound } from '@/components/ui';
import { useSession } from '@/lib/session';

export default function NewJobRoute() {
  const s = useSession();
  const router = useRouter();
  if (!s.can('processes.start')) return <PageNotFound />;
  return <JobStart key={router.bfcacheId} onClose={() => router.replace('/jobs')} onSaved={(j) => router.replace(`/jobs/${j.id}`)} />;
}
