/** Vehicles given out, on the page of a vehicle, a driver or a client. And the two tabs of Vehicles. */
'use client';
import { KeyRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { RelatedList } from '@/components/related-list';
import { Button, Tabs } from '@/components/ui';
import { day, exactMoney } from '@/lib/format';
import { Hire, HireBadge, terms, useHireRights } from './types';

export function VehicleTabs({ at }: { at: 'vehicles' | 'given-out' }) {
  const router = useRouter();
  if (!useHireRights().view) return null;
  return <div className="mb-4"><Tabs value={at} onChange={(to) => router.push(to === 'vehicles' ? '/vehicles' : '/vehicles/given-out')} items={[{ value: 'vehicles', label: 'Vehicles' }, { value: 'given-out', label: 'Given out' }]} /></div>;
}

export function HirePanel({ by, id, name, empty, out, stopped }: { by: 'vehicle' | 'driver' | 'customer'; id: string; name: string; empty: string; /** It is out already. */ out?: boolean; /** Retired or not active: nothing new can be given. */ stopped?: boolean }) {
  const may = useHireRights();
  const router = useRouter();
  if (!may.view) return null;
  return (
    <RelatedList<Hire>
      title={by === 'vehicle' ? 'Given out' : 'Vehicles given to them'} path="/hires" filters={{ [by === 'customer' ? 'customerPartnerId' : `${by}Id`]: id }} empty={empty}
      row={(h) => ({
        href: `/vehicles/given-out/${h.id}`, title: by === 'vehicle' ? h.who : h.vehicle, badge: <HireBadge hire={h} />,
        note: h.status === 'ended' ? `${day(h.startsOn)} to ${day(h.endedOn!)}` : `${terms(h)}${h.nextDueOn ? `, next ${day(h.nextDueOn)}` : ''}`, value: h.owed ? `Owes ${exactMoney(h.owed, h.currency)}` : undefined,
      })}
      action={may.manage && !out && !stopped && <Button size="sm" variant="secondary" icon={<KeyRound className="h-3.5 w-3.5" />} onClick={() => router.push(`/vehicles/given-out/new?${new URLSearchParams({ [by]: id, name })}`)}>{by === 'vehicle' ? 'Give it out' : 'Give a vehicle'}</Button>}
    />
  );
}
