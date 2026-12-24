'use client';
import { useParams, useRouter } from 'next/navigation';
import { RouteDetail } from '@/components/routes/route-detail';

export default function RouteRoute() {
  const { id } = useParams<{ id: string }>();
  return <RouteDetail key={`${useRouter().bfcacheId}${id}`} id={id} />;
}
