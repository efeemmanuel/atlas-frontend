'use client';
import { useParams, useRouter } from 'next/navigation';
import { PayoutDetail } from '@/components/cash/payout-detail';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <PayoutDetail key={useRouter().bfcacheId} id={id} />;
}
