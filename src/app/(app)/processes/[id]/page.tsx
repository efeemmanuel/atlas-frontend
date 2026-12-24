'use client';
import { useParams, useRouter } from 'next/navigation';
import { ProcessDetail } from '@/components/processes/process-detail';

export default function ProcessRoute() {
  const { id } = useParams<{ id: string }>();
  return <ProcessDetail key={useRouter().bfcacheId} id={id} />;
}
