'use client';
import { useParams, useRouter } from 'next/navigation';
import { TripForm } from '@/components/bus/trip-form';

export default function ChangeTripRoute() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const back = () => router.replace(`/trips/${id}`);
  return <TripForm key={router.bfcacheId} id={id} onClose={back} onSaved={back} />;
}
