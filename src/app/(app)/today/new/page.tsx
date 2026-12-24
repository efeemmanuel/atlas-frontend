'use client';
import { useRouter } from 'next/navigation';
import { DeliveryForm, useCanCreateDeliveries } from '@/components/shipments/delivery-form';
import { PageNotFound } from '@/components/ui';

export default function NewDeliveryRoute() {
  const router = useRouter();
  if (!useCanCreateDeliveries()) return <PageNotFound />;
  return <DeliveryForm key={router.bfcacheId} onClose={() => router.replace('/today')} onSaved={(x) => router.replace(x.expectedDeliveryTo ? `/today?day=${x.expectedDeliveryTo}` : '/today')} />;
}
