'use client';
import { useParams, useRouter } from 'next/navigation';
import { CashHandoverDetail } from '@/components/cash/handover-detail';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <CashHandoverDetail key={useRouter().bfcacheId} id={id} />;
}
