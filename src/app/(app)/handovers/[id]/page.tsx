'use client';
import { useParams, useRouter } from 'next/navigation';
import { HandoverDetail } from '@/components/handovers/handover-detail';

export default function HandoverDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return <HandoverDetail key={useRouter().bfcacheId} id={id} />;
}
