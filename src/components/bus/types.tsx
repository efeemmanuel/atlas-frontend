/** Passenger transport: trips, seats and tickets, as the API returns them. */
import { Badge } from '@/components/ui';
import { day, isHidden } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Where } from './where-map';

export type TripStatus = 'scheduled' | 'boarding' | 'departed' | 'arrived' | 'cancelled';
export type PaidBy = 'cash' | 'transfer' | 'card';
export const PAID: Record<PaidBy, string> = { cash: 'Cash', transfer: 'Transfer', card: 'Card' };

export interface Terminal { id: string; branchId: string; name: string; city: string; address: string | null; latitude: number | null; longitude: number | null; active: boolean }
interface End { id: string; name: string; city: string }
export interface BusRoute { id: string; fare: number | null; minutes: number; active: boolean; from: End & { active: boolean }; to: End & { active: boolean }; upcoming: number; lastSeats: number | null }
export interface Trip {
  id: string; number: string; status: TripStatus; lineId: string; branchId: string; toBranchId: string; departsAt: string; arrivesAt: string; departedAt: string | null; arrivedAt: string | null; minutes: number;
  fare: number | null; seats: number; note: string | null; cancelReason: string | null; from: End; to: End;
  vehicle: { id: string; registration: string; type: string } | null; driver: { id: string; name: string } | null;
  /** It should have left, and didn't. */
  late: boolean;
  sold: number; boarded: number; unpaid: number;
}
export interface Passenger {
  id: string; number: string; seat: number; name: string; phone: string | null; kinName: string | null; kinPhone: string | null; fare: number | null; paidBy: PaidBy | null; paidAt: string | null;
  status: 'booked' | 'boarded' | 'missed' | 'cancelled'; cancelReason: string | null; refunded: boolean; token: string | null; soldBy: string | null; soldAt: string;
}
export interface FullTrip extends Trip {
  where: (Where & { arrivesAt: string }) | null;
  /** What the driver reported and nobody handled yet. */
  problems: { id: string; kind: string; title: string; note: string | null; latitude: number | null; longitude: number | null; at: string }[];
  takings: number | null; toRefund: number; passengers: Passenger[];
  you: { change: boolean; sell: boolean; refund: boolean; board: boolean; startBoarding: boolean; depart: boolean; arrive: boolean; link: boolean; handle: boolean };
}
export interface TripSummary { trips: number; sold: number; seats: number; onTheWay: number; late: number; toRefund: number; currency: string }

const SAID: Record<TripStatus, [string, 'info' | 'warn' | 'ok' | 'bad' | 'neutral']> = { scheduled: ['Planned', 'neutral'], boarding: ['Boarding', 'info'], departed: ['On the way', 'info'], arrived: ['Arrived', 'ok'], cancelled: ['Cancelled', 'bad'] };
export const TripBadge = ({ trip: t }: { trip: Pick<Trip, 'status' | 'late'> }) => (t.late ? <Badge tone="warn">{t.status === 'boarding' ? 'Boarding, late' : 'Should have left'}</Badge> : <Badge tone={SAID[t.status][1]}>{SAID[t.status][0]}</Badge>);

export function TicketBadge({ of: k }: { of: Pick<Passenger, 'status' | 'refunded' | 'paidAt'> }) {
  if (k.status === 'cancelled') return <Badge>{k.refunded ? 'Paid back' : 'Cancelled'}</Badge>;
  if (k.status === 'boarded') return <Badge tone="ok">On the bus</Badge>;
  if (k.status === 'missed') return <Badge tone="warn">Missed it</Badge>;
  return k.paidAt ? <Badge tone="info">Paid</Badge> : <Badge tone="warn">Not paid</Badge>;
}

/** "9 h 30 min" */
export const long = (minutes: number) => [Math.floor(minutes / 60) && `${Math.floor(minutes / 60)} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ');
export const way = (t: { from: End; to: End }) => `${t.from.name} to ${t.to.name}`;
/** The day of a moment, in the business's timezone. */
export const dayOf = (at: string, timeZone?: string) => day(new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(at)));
export const ticketUrl = (token: string) => `${window.location.origin}/b/${token}`;
export const known = (phone: string | null | undefined) => !!phone && !isHidden(phone);

export function useBusRights() {
  const s = useSession();
  const view = s.moduleOn('passengers') && s.can('passengers.view');
  return { view, plan: view && s.can('passengers.plan'), sell: view && s.can('passengers.sell'), prices: s.can('private.prices') };
}
