'use client';
import { useParams, useRouter } from 'next/navigation';
import { PersonDetail } from '@/components/staff/person';

export default function PersonRoute() {
  const { id } = useParams<{ id: string }>();
  return <PersonDetail key={useRouter().bfcacheId} id={id} />;
}
