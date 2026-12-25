'use client';
import { useParams, useRouter } from 'next/navigation';
import { HireDetail } from '@/components/hires/hire-detail';

export default function HireRoute() {
  const { id } = useParams<{ id: string }>();
  return <HireDetail key={useRouter().bfcacheId} id={id} />;
}
