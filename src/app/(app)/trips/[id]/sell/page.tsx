'use client';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { SellPage } from '@/components/bus/sell-page';

export default function SellRoute() {
  const { id } = useParams<{ id: string }>();
  const seat = Number(useSearchParams().get('seat')) || undefined;
  const router = useRouter();
  const back = () => router.replace(`/trips/${id}`);
  return <SellPage key={router.bfcacheId} id={id} seat={seat} onClose={back} onDone={back} />;
}
