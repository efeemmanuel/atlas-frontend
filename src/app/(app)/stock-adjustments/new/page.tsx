'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AdjustmentForm } from '@/components/stock/adjustment-forms';
import { useCanAdjust, useStartAt } from '@/components/stock/pickers';
import { PageNotFound } from '@/components/ui';
import { useSession } from '@/lib/session';

export default function NewAdjustmentRoute() {
  const router = useRouter();
  const canWrite = useCanAdjust();
  const location = useStartAt();
  // Reported first, and decided by somebody else.
  const reported = useSession().branding.protection.losses;
  useEffect(() => { if (reported) router.replace('/losses/new'); }, [reported, router]);
  if (!canWrite) return <PageNotFound />;
  if (reported) return null;
  return <AdjustmentForm key={router.bfcacheId} location={location} onClose={() => router.replace('/stock-adjustments')} onDone={() => router.replace('/stock-adjustments')} />;
}
