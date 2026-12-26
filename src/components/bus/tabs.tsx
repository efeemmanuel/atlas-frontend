/** The tabs of Trips: the trips themselves, the money taken for tickets, and where buses go for how much. */
'use client';
import { useRouter } from 'next/navigation';
import { Tabs } from '@/components/ui';
import { useBusRights } from './types';

const AT = { trips: '/trips', money: '/trips/money', setup: '/trips/fares' } as const;
export function TripTabs({ at }: { at: keyof typeof AT }) {
  const router = useRouter();
  const may = useBusRights();
  return (
    <div className="mb-4">
      <Tabs value={at} onChange={(to) => router.push(AT[to])} items={[{ value: 'trips', label: 'Trips' }, ...(may.prices ? [{ value: 'money' as const, label: 'Ticket money' }] : []), { value: 'setup', label: 'Terminals and fares' }]} />
    </div>
  );
}
