'use client';
import { useRouter } from 'next/navigation';
import { CameInForm } from '@/components/stock/came-in-form';
import { useCanWriteReceipts, usePlainStock, useStartAt } from '@/components/stock/pickers';
import { PageNotFound } from '@/components/ui';

export default function CameInRoute() {
  const router = useRouter();
  const [may, plain] = [useCanWriteReceipts(), usePlainStock()];
  const location = useStartAt();
  if (!may || !plain) return <PageNotFound />;
  const done = () => router.replace('/stock');
  return <CameInForm key={router.bfcacheId} location={location} onClose={done} onDone={done} />;
}
