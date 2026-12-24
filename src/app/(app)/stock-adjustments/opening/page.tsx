'use client';
import { useRouter } from 'next/navigation';
import { OpeningForm } from '@/components/stock/adjustment-forms';
import { useCanOpenStock, useStartAt } from '@/components/stock/pickers';
import { PageNotFound } from '@/components/ui';

export default function OpeningStockRoute() {
  const router = useRouter();
  const canWrite = useCanOpenStock();
  const location = useStartAt();
  if (!canWrite) return <PageNotFound />;
  return <OpeningForm key={router.bfcacheId} location={location} onClose={() => router.replace('/stock-adjustments')} onDone={() => router.replace('/stock-adjustments')} />;
}
