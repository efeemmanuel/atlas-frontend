'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCanCreateShipments } from '@/components/shipments/access';
import { ShipmentForm } from '@/components/shipments/shipment-form';
import { PageNotFound } from '@/components/ui';

export default function NewShipmentRoute() {
  const router = useRouter();
  const canCreate = useCanCreateShipments();
  const orderId = useSearchParams().get('order') ?? undefined; // set when an order is being shipped
  if (!canCreate) return <PageNotFound />;
  return <ShipmentForm key={router.bfcacheId} orderId={orderId} onClose={() => router.replace(orderId ? `/orders/${orderId}` : '/shipments')} onSaved={(x) => router.replace(`/shipments/${x.id}`)} />;
}
