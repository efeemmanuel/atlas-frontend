'use client';
import { useParams, useRouter } from 'next/navigation';
import { DriverDetail } from '@/components/fleet/driver-detail';

export default function DriverDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return <DriverDetail key={useRouter().bfcacheId} id={id} />;
}
