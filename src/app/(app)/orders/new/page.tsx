'use client';
import { useRouter } from 'next/navigation';
import { useCanWriteOrders } from '@/components/orders/access';
import { OrderForm } from '@/components/orders/order-form';
import { PageNotFound } from '@/components/ui';

export default function NewOrderRoute() {
  const router = useRouter();
  if (!useCanWriteOrders()) return <PageNotFound />;
  return <OrderForm key={router.bfcacheId} onClose={() => router.replace('/orders')} onSaved={(o) => router.replace(`/orders/${o.id}`)} />;
}
