'use client';
import { useParams, useRouter } from 'next/navigation';
import { VehicleDetail } from '@/components/fleet/vehicle-detail';

export default function VehicleDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return <VehicleDetail key={useRouter().bfcacheId} id={id} />;
}
