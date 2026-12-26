'use client';
import { useRouter } from 'next/navigation';
import { TripForm } from '@/components/bus/trip-form';

export default function NewTripRoute() {
  const router = useRouter();
  return <TripForm key={router.bfcacheId} onClose={() => router.back()} onSaved={(id) => router.replace(`/trips/${id}`)} />;
}
