'use client';
import { useRouter } from 'next/navigation';
import { useFromPlan } from '@/components/processes/from-plan';
import { ProductionForm } from '@/components/production/production-form';
import { useCanRecordProduction } from '@/components/production/types';
import { blankLine } from '@/components/stock/incoming-lines';
import { useStartAt } from '@/components/stock/pickers';
import { PageNotFound, Skeleton } from '@/components/ui';

function FreshForm() {
  const router = useRouter();
  const canRecord = useCanRecordProduction();
  const location = useStartAt();
  const plan = useFromPlan('made');
  if (!canRecord) return <PageNotFound />;
  if (plan.waiting) return <Skeleton className="h-96 w-full" />;
  const back = plan.id ? `/plans/${plan.id}` : '/production';
  return (
    <ProductionForm location={location ?? plan.place} start={plan.lines && { ...blankLine(), ...plan.lines[0] }} onClose={() => router.replace(back)}
      onSaved={async (page, made) => { await plan.join(made.type, made.id); router.replace(plan.id && made.type === 'production' ? back : page); }} />
  );
}

/** A new visit starts afresh: what the plan still asks for may have changed since the last one. */
export default function NewProductionRoute() {
  return <FreshForm key={useRouter().bfcacheId} />;
}
