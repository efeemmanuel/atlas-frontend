'use client';
import { useParams, useRouter } from 'next/navigation';
import { RiderPaymentDetail } from '@/components/rider-pay/payment-detail';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <RiderPaymentDetail key={useRouter().bfcacheId} id={id} />;
}
