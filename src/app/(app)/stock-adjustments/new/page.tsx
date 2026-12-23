'use client';
import { useRouter } from 'next/navigation';
import { AdjustmentForm } from '@/components/stock/adjustment-forms';
import { useCanAdjust, useStartAt } from '@/components/stock/pickers';
import { PageNotFound } from '@/components/ui';

export default function NewAdjustmentRoute() {
  const router = useRouter();
  const canWrite = useCanAdjust();
  const location = useStartAt();
  if (!canWrite) return <PageNotFound />;
  return <AdjustmentForm key={router.bfcacheId} location={location} onClose={() => router.replace('/stock-adjustments')} onDone={() => router.replace('/stock-adjustments')} />;
}
