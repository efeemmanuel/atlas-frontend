'use client';
import { useParams, useRouter } from 'next/navigation';
import { LossDetail } from '@/components/losses/loss-detail';

export default function LossRoute() {
  const { id } = useParams<{ id: string }>();
  return <LossDetail key={useRouter().bfcacheId} id={id} />;
}
