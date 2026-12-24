'use client';
import { useRouter } from 'next/navigation';
import { CountForm } from '@/components/counts/count-form';
import { useStartAt } from '@/components/stock/pickers';
import { PageNotFound } from '@/components/ui';
import { useSession } from '@/lib/session';

export default function NewStockCountRoute() {
  const s = useSession();
  const router = useRouter();
  const location = useStartAt();
  if (!s.can('counts.start') || !s.can('locations.view')) return <PageNotFound />;
  return <CountForm key={router.bfcacheId} location={location} onClose={() => router.replace('/stock-counts')} onDone={(id) => router.replace(`/stock-counts/sheets/${id}`)} />;
}
