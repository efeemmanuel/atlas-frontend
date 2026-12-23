'use client';
import { useRouter } from 'next/navigation';
import { ProductionForm } from '@/components/production/production-form';
import { useCanRecordProduction } from '@/components/production/types';
import { useStartAt } from '@/components/stock/pickers';
import { PageNotFound } from '@/components/ui';

export default function NewProductionRoute() {
  const router = useRouter();
  const canRecord = useCanRecordProduction();
  const location = useStartAt();
  if (!canRecord) return <PageNotFound />;
  return <ProductionForm key={router.bfcacheId} location={location} onClose={() => router.replace('/production')} onSaved={(page) => router.replace(page)} />;
}
