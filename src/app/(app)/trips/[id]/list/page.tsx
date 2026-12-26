'use client';
import { useParams } from 'next/navigation';
import { PassengerList } from '@/components/bus/passenger-list';

export default function PassengerListRoute() {
  const { id } = useParams<{ id: string }>();
  return <PassengerList id={id} />;
}
