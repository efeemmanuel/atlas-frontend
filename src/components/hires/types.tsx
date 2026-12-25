/** Vehicles given out: to a driver who pays for the one they drive, or to a client by the day, week or month. */
import { Badge } from '@/components/ui';
import { exactMoney } from '@/lib/format';
import { useSession } from '@/lib/session';

export type Every = 'day' | 'week' | 'month';
export interface Hire {
  id: string; number: string; branchId: string; to: 'driver' | 'client'; whoId: string; who: string; vehicleId: string; vehicle: string; vehicleType: string;
  every: Every; amount: number; currency: string; startsOn: string; firstDueOn: string; endsOn: string | null; status: 'running' | 'ended'; endedOn: string | null;
  /** The day agreed is over and it isn't back. */
  backLate: boolean;
  owed: number; late: number; lateSince: string | null; nextDueOn: string | null;
}
export interface HireDay { id: string; last: boolean; dueOn: string; amount: number; paid: number; status: 'open' | 'paid' | 'let_off'; late: boolean; coming: boolean; letOffReason: string | null; letOffBy: string | null }
export interface HirePaid { id: string; number: string; amount: number; method: string; reference: string | null; paidOn: string; note: string | null; reversedAt: string | null; reverseReason: string | null; recordedBy: string }
export interface FullHire extends Hire {
  today: string; note: string | null; endNote: string | null; by: string; endedBy: string | null; drivenBy: { id: string; name: string } | null;
  paid: number; letOff: number; days: number; lastDueOn: string | null; charges: HireDay[]; payments: HirePaid[];
}
export interface HireSummary { running: number; clients: number; total: number; back: number; owed: number; late: number; lateCount: number; received: number; currency: string }

export const terms = (h: Pick<Hire, 'amount' | 'currency' | 'every'>) => `${exactMoney(h.amount, h.currency)} every ${h.every}`;
export const whoHref = (h: Pick<Hire, 'to' | 'whoId'>) => (h.to === 'client' ? `/customers/${h.whoId}` : `/drivers/${h.whoId}`);

export function HireBadge({ hire: h }: { hire: Hire }) {
  if (h.late > 0) return <Badge tone="bad">Late</Badge>;
  if (h.backLate) return <Badge tone="warn">Should be back</Badge>;
  if (h.status === 'ended') return <Badge>Came back</Badge>;
  return h.owed > 0 ? <Badge tone="warn">Due today</Badge> : <Badge tone="ok">Up to date</Badge>;
}

/** What this user may do. All of it needs seeing prices too. */
export function useHireRights() {
  const s = useSession();
  const view = s.moduleOn('hires') && s.can('private.prices') && s.can('hires.view');
  return { view, manage: view && s.can('hires.manage'), pay: view && s.can('hires.pay'), forgive: view && s.can('hires.forgive') };
}
