'use client';
import { useRouter } from 'next/navigation';
import { PlanStart } from '@/components/processes/plan-form';
import { PageNotFound } from '@/components/ui';
import { useSession } from '@/lib/session';

export default function NewPlanRoute() {
  const s = useSession();
  const router = useRouter();
  if (!s.can('processes.start')) return <PageNotFound />;
  return <PlanStart key={router.bfcacheId} onClose={() => router.replace('/plans')} onSaved={(p) => router.replace(`/plans/${p.id}`)} />;
}
