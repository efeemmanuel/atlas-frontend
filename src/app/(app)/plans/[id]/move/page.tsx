'use client';
import { useParams, useRouter } from 'next/navigation';
import { MovePage } from '@/components/processes/move-page';

export default function MoveRoute() {
  const { id } = useParams<{ id: string }>();
  return <MovePage key={useRouter().bfcacheId} runId={id} />;
}
