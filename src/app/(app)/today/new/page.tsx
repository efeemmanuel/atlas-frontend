'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { DeliveryForm, useCanCreateDeliveries } from '@/components/shipments/delivery-form';
import { FullShipment } from '@/components/shipments/types';
import { PageNotFound } from '@/components/ui';

export default function NewDeliveryRoute() {
  const router = useRouter();
  // From a client's own page: that client is already filled in.
  const q = useSearchParams();
  const client = q.get('client');
  if (!useCanCreateDeliveries()) return <PageNotFound />;
  // Somebody from outside still needs their link, which is on the delivery's own page.
  const saved = (x: FullShipment) => (x.provision === 'external' ? `/shipments/${x.id}` : x.expectedDeliveryTo ? `/today?day=${x.expectedDeliveryTo}` : '/today');
  return <DeliveryForm key={`${router.bfcacheId}${client}`} client={client ? { id: client, label: q.get('name') ?? 'Chosen client' } : null} onClose={() => router.replace('/today')} onSaved={(x) => router.replace(saved(x))} />;
}
