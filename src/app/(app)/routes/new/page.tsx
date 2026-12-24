'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { RouteForm } from '@/components/routes/route-form';

export default function NewRouteRoute() {
  const router = useRouter();
  const q = useSearchParams(), of = (k: string) => q.get(k) ?? undefined;
  const chosen = q.get('shipments')?.split(',').filter(Boolean) ?? [];
  const person = (k: string) => (of(k) ? { id: of(k)!, label: of(`${k}Name`) || 'Chosen' } : null);
  return <RouteForm key={`${router.bfcacheId}${q}`} chosen={chosen} from={{ day: of('day'), time: of('time'), startId: of('start'), stopMinutes: of('stop'), driver: person('driver'), vehicle: person('vehicle') }} onClose={() => router.replace('/routes')} onSaved={(id) => router.replace(`/routes/${id}`)} />;
}
