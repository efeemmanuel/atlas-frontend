'use client';
import { useParams, useRouter } from 'next/navigation';
import { CountPage } from '@/components/processes/count-page';

export default function CountRoute() {
  const { id, countId } = useParams<{ id: string; countId: string }>();
  return <CountPage key={useRouter().bfcacheId} runId={id} countId={countId} />;
}
