/** What a passenger sees of their own ticket, without signing in: the seat, when to be where, and later where the trip stands. */
'use client';
import { Printer } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { useLive } from '@/components/command/data';
import { Badge, Button, EmptyState, Fact, Facts, Notice, Panel, Skeleton, Steps, TextLink } from '@/components/ui';
import { DEFAULT_BRAND } from '@/lib/appearance';
import { clock, exactMoney, words } from '@/lib/format';
import { dayOf, TicketBadge, TripStatus } from './types';
import { BY, Where, WhereMap } from './where-map';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Place { name: string; city: string; address: string | null }
interface Page {
  business: { name: string; logoUrl: string | null; brandColor: string | null; phone: string | null; currency: string; timezone: string; country: string };
  ticket: { number: string; seat: number; name: string; fare: number; paid: boolean; status: 'booked' | 'boarded' | 'missed' | 'cancelled'; refunded: boolean };
  trip: { number: string; status: TripStatus; late: boolean; departsAt: string; departedAt: string | null; arrivedAt: string | null; arrivesAt: string; from: Place; to: Place; vehicle: { registration: string; type: string } | null; driver: string | null; cancelReason: string | null; /** Only while it is on the way, and only for who is on it. */ where: Where | null };
}

export function TicketPage() {
  const { token } = useParams<{ token: string }>();
  const { data: x, error } = useLive<Page>(`/bus-ticket/${token}`, 15);
  const calm = useSyncExternalStore(() => () => {}, still, () => true);
  const brand = x?.business.brandColor;
  useEffect(() => {
    if (x) document.documentElement.style.setProperty('--brand', brand ?? DEFAULT_BRAND);
  }, [x, brand]);
  if (!x) return error ? <Panel><EmptyState title="Can't show this">{error}</EmptyState></Panel> : <Panel><Skeleton className="h-96 w-full" /></Panel>;
  const { business: b, ticket: k, trip: t } = x;
  const at = (d: string) => clock(d, b.timezone);
  const gone = k.status === 'cancelled' || t.status === 'cancelled';
  const [title, note] =
    k.status === 'cancelled' ? ['This ticket is cancelled', k.refunded ? 'Your money was paid back.' : `Contact ${b.name} if you did not expect this.`]
    : t.status === 'cancelled' ? ['This trip does not go', `${t.cancelReason ? `${t.cancelReason}. ` : ''}Contact ${b.name} for another trip${k.paid ? ' or your money back' : ''}.`]
    : k.status === 'missed' ? ['The bus left without you', `Contact ${b.name} about another trip.`]
    : t.status === 'arrived' ? ['You have arrived', `Thank you for travelling with ${b.name}.`]
    : t.status === 'departed' ? ['On the way', `Expected at ${t.to.name} about ${at(t.arrivesAt)}, ${BY[t.where?.by ?? 'usual']}.`]
    : t.status === 'boarding' ? ['Boarding now', `Get on at ${t.from.name}. Your seat is ${k.seat}.`]
    : t.late ? ['Leaving late', `It was planned for ${at(t.departsAt)}. Stay close to ${t.from.name}.`]
    : [`Leaves at ${at(t.departsAt)}`, `${dayOf(t.departsAt, b.timezone)}, from ${t.from.name}. Come half an hour early.`];
  const end = (p: Place, label: string, time: string) => <div className="min-w-0"><p className="text-xs text-muted">{label} {time}</p><p className="mt-1 text-lg font-semibold text-fg">{p.name}</p><p className="text-sm text-muted">{[p.address, p.city].filter(Boolean).join(', ')}</p></div>;
  return (
    <div className="space-y-4">
      {error && <Notice tone="warn">No connection right now. This is the last we heard.</Notice>}
      <Panel className="paper">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            {/* The business's own logo, from wherever they keep it. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {b.logoUrl ? <img src={b.logoUrl} alt={b.name} className="mb-4 max-h-12 max-w-40 object-contain object-left" /> : <p className="mb-4 text-sm font-semibold text-fg">{b.name}</p>}
            <h1 className="text-3xl font-semibold tracking-tight text-fg">{title}</h1>
            <p className="mt-1 text-sm text-muted">{note}</p>
          </div>
          {!gone && <div className="shrink-0 rounded-panel bg-brand px-5 py-3 text-center text-brand-fg"><p className="text-xs font-medium">Seat</p><p className="text-4xl font-semibold tabular-nums">{k.seat}</p></div>}
        </div>
        {!gone && k.status !== 'missed' && <div className="mt-6 border-t border-line pt-5"><Steps label="How far your trip is" current={{ scheduled: 0, boarding: 1, departed: 2, arrived: 3, cancelled: 0 }[t.status]} finished={t.status === 'arrived'} items={['Planned', 'Boarding', 'On the way', 'Arrived'].map((label) => ({ label }))} /></div>}
        <div className="mt-6 grid gap-5 border-t border-line pt-5 sm:grid-cols-2">{end(t.from, t.departedAt ? 'Left at' : 'Leaves', at(t.departedAt ?? t.departsAt))}{end(t.to, t.arrivedAt ? 'Arrived at' : 'About', at(t.arrivedAt ?? t.arrivesAt))}</div>
        <div className="mt-6 border-t border-line pt-5">
          <Facts>
            <Fact label="Passenger">{k.name}</Fact><Fact label="Ticket"><span className="flex items-center gap-2">{k.number}<TicketBadge of={{ status: k.status, refunded: k.refunded, paidAt: k.paid ? 'yes' : null }} /></span></Fact>
            <Fact label="Day">{dayOf(t.departsAt, b.timezone)}</Fact><Fact label="Fare">{exactMoney(k.fare, b.currency)}</Fact>
            <Fact label="Bus">{t.vehicle && `${t.vehicle.registration} (${words(t.vehicle.type).toLowerCase()})`}</Fact><Fact label="Driver">{t.driver}</Fact>
            <Fact label="Questions">{b.phone && <TextLink href={`tel:${b.phone}`}>{b.phone}</TextLink>}</Fact>
          </Facts>
        </div>
        {!gone && !k.paid && <div className="mt-5"><Badge tone="warn">Pay at the terminal before you get on</Badge></div>}
      </Panel>
      {t.where && <WhereMap where={t.where} to={t.to.name} type={t.vehicle?.type ?? 'bus'} country={b.country} motion={!calm} />}
      {!gone && <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print or save as PDF</Button>}
    </div>
  );
}
