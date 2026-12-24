'use client';
import { useParams, useRouter } from 'next/navigation';
import { OrderDetail } from '@/components/orders/order-detail';

export default function OrderDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return <OrderDetail key={useRouter().bfcacheId} id={id} />;
}
