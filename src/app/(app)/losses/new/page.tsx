'use client';
import { useRouter } from 'next/navigation';
import { AdjustmentForm } from '@/components/stock/adjustment-forms';
import { useCanAdjust, useStartAt } from '@/components/stock/pickers';
import { PageNotFound } from '@/components/ui';
import { useSession } from '@/lib/session';

export default function ReportLossRoute() {
  const router = useRouter();
  const canWrite = useCanAdjust();
  const location = useStartAt();
  const on = useSession().branding.protection.losses;
  if (!canWrite || !on) return <PageNotFound />;
  return <AdjustmentForm key={router.bfcacheId} location={location} onClose={() => router.replace('/losses')} onDone={(id) => router.replace(`/losses/${id}`)} />;
}
