'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { RouteForm } from '@/components/routes/route-form';

export default function NewRouteRoute() {
  const router = useRouter();
  const chosen = useSearchParams().get('shipments')?.split(',').filter(Boolean) ?? [];
  return <RouteForm key={`${router.bfcacheId}${chosen}`} chosen={chosen} onClose={() => router.replace('/routes')} onSaved={(id) => router.replace(`/routes/${id}`)} />;
}
