'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCanWriteOrders } from '@/components/orders/access';
import { OrderForm } from '@/components/orders/order-form';
import { PageNotFound } from '@/components/ui';

export default function NewOrderRoute() {
  const router = useRouter();
  const params = useSearchParams(); // the customer, when started from their page
  const id = params.get('customer');
  const customer = id ? { id, label: params.get('name') ?? 'Chosen customer' } : null;
  if (!useCanWriteOrders()) return <PageNotFound />;
  return <OrderForm key={router.bfcacheId} customer={customer} onClose={() => router.replace(id ? `/customers/${id}` : '/orders')} onSaved={(o) => router.replace(`/orders/${o.id}`)} />;
}
