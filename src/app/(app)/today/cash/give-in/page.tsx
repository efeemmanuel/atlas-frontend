'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { GiveInForm } from '@/components/cash/give-in';

export default function GiveInRoute() {
  const router = useRouter();
  const q = useSearchParams();
  const driver = q.get('driver') ?? undefined, carrier = q.get('carrier') ?? undefined;
  return <GiveInForm key={`${router.bfcacheId}${q}`} driver={driver} carrier={carrier} name={q.get('name') || carrier || 'the driver'} onClose={() => router.back()} onSaved={(id) => router.replace(`/today/cash/${id}`)} />;
}
