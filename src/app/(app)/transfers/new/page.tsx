'use client';
import { useRouter } from 'next/navigation';
import { useFromPlan } from '@/components/processes/from-plan';
import { useStartAt } from '@/components/stock/pickers';
import { TransferForm } from '@/components/transfers/transfer-form';
import { useCanWriteTransfers } from '@/components/transfers/types';
import { PageNotFound, Skeleton } from '@/components/ui';

function FreshForm() {
  const router = useRouter();
  const canWrite = useCanWriteTransfers();
  const from = useStartAt();
  const plan = useFromPlan('left');
  if (!canWrite) return <PageNotFound />;
  if (plan.waiting) return <Skeleton className="h-96 w-full" />;
  return <TransferForm from={from} to={plan.place} lines={plan.lines} onClose={() => router.replace(plan.id ? `/plans/${plan.id}` : '/transfers')} onSaved={async (t) => { await plan.join('transfer', t.id); router.replace(`/transfers/${t.id}`); }} />;
}

/** A new visit starts afresh: what the plan still asks for may have changed since the last one. */
export default function NewTransferRoute() {
  return <FreshForm key={useRouter().bfcacheId} />;
}
