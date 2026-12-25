'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { HireForm } from '@/components/hires/hire-form';

export default function NewHireRoute() {
  const router = useRouter();
  const q = useSearchParams();
  const of = (k: string) => (q.get(k) ? { id: q.get(k)!, label: q.get('name') || 'Chosen' } : null);
  return <HireForm key={`${router.bfcacheId}${q}`} from={{ vehicle: of('vehicle'), driver: of('driver'), client: of('customer') }} onClose={() => router.back()} onSaved={(id) => router.replace(`/vehicles/given-out/${id}`)} />;
}
