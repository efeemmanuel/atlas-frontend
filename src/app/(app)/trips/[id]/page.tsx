'use client';
import { useParams, useRouter } from 'next/navigation';
import { TripDetail } from '@/components/bus/trip-detail';

export default function TripRoute() {
  const { id } = useParams<{ id: string }>();
  return <TripDetail key={useRouter().bfcacheId} id={id} />;
}
