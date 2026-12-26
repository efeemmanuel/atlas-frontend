/** Who is out now with which vehicle, and for whom: in the lists, and on a vehicle's or driver's own page. Worked out by the API from the shipments and trips on the road. */
'use client';
import { Fact, Facts, Panel, TextLink } from '@/components/ui';
import { useSession } from '@/lib/session';
import { OutNow } from './types';

const parts = (now: OutNow, show: 'driver' | 'vehicle') => ({
  who: show === 'driver' ? now.driver?.name : now.vehicle?.registration,
  // Two names fit; the rest are a number.
  clients: now.trip ? `to ${now.trip.to}` : now.clients?.length ? `for ${now.clients.slice(0, 2).join(', ')}${now.clients.length > 2 ? ` and ${now.clients.length - 2} more` : ''}` : '',
  deliveries: now.trip ? `${now.trip.passengers} ${now.trip.passengers === 1 ? 'passenger' : 'passengers'}` : now.deliveries ? `${now.deliveries} ${now.deliveries === 1 ? 'delivery' : 'deliveries'}` : '',
});

export function OutWith({ now, show }: { now?: OutNow | null; show: 'driver' | 'vehicle' }) {
  if (!now) return <span className="text-muted">—</span>;
  const p = parts(now, show);
  return <><span className="font-medium">{p.who ?? (p.deliveries || 'On the road')}</span>{(p.clients || (p.who && p.deliveries)) && <span className="block text-xs font-normal text-muted">{[p.who && p.deliveries, p.clients].filter(Boolean).join(' ')}</span>}</>;
}

/** Nothing while it isn't out. */
export function OutPanel({ now, show }: { now?: OutNow | null; show: 'driver' | 'vehicle' }) {
  const s = useSession();
  if (!now) return null;
  const live = s.can('vehicles.view') && <span className="text-sm"><TextLink href="/command-center">See it on the map</TextLink></span>;
  return (
    <Panel title="Out now" action={live}>
      <Facts>
        <Fact label="Driver">{show === 'driver' && now.driver && <TextLink href={`/drivers/${now.driver.id}`}>{now.driver.name}</TextLink>}</Fact>
        <Fact label="Vehicle">{show === 'vehicle' && now.vehicle && <TextLink href={`/vehicles/${now.vehicle.id}`}>{now.vehicle.registration}</TextLink>}</Fact>
        <Fact label="Trip">{now.trip && <TextLink href={`/trips/${now.trip.id}`}>{now.trip.number} to {now.trip.to}</TextLink>}</Fact>
        <Fact label="Passengers">{now.trip?.passengers}</Fact>
        <Fact label="Deliveries with it">{now.deliveries}</Fact>
        <Fact label="Carrying for">{now.clients?.join(', ')}</Fact>
      </Facts>
    </Panel>
  );
}
