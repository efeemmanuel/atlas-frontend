'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCanWriteOrders } from '@/components/orders/access';
import { OrderForm } from '@/components/orders/order-form';
import { useFromPlan } from '@/components/processes/from-plan';
import { PageNotFound, Skeleton } from '@/components/ui';

function FreshForm() {
  const router = useRouter();
  const params = useSearchParams(); // the customer, when started from their page
  const plan = useFromPlan('left');
  const id = params.get('customer');
  const customer = id ? { id, label: params.get('name') ?? 'Chosen customer' } : null;
  if (!useCanWriteOrders()) return <PageNotFound />;
  if (plan.waiting) return <Skeleton className="h-96 w-full" />;
  return <OrderForm customer={customer} branch={plan.branchId} lines={plan.lines?.map((l) => ({ ...l, from: plan.place, unitPrice: l.product.price != null ? String(l.product.price) : '' }))} onClose={() => router.replace(plan.id ? `/plans/${plan.id}` : id ? `/customers/${id}` : '/orders')} onSaved={async (o) => { await plan.join('order', o.id); router.replace(`/orders/${o.id}`); }} />;
}

/** A new visit starts afresh: what the plan still asks for may have changed since the last one. */
export default function NewOrderRoute() {
  return <FreshForm key={useRouter().bfcacheId} />;
}
