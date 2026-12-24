'use client';
import { useParams, useRouter } from 'next/navigation';
import { PlanDetail } from '@/components/processes/plan-detail';

export default function JobRoute() {
  const { id } = useParams<{ id: string }>();
  return <PlanDetail key={useRouter().bfcacheId} id={id} />;
}
