/** Money collected at the door: with the driver, counted twice in the office, then paid to the client it belongs to. */
import { Badge } from '@/components/ui';
import { useSession } from '@/lib/session';

export type FeeFrom = 'receiver' | 'goods' | 'client' | 'paid';
/** Who can pay for a delivery here. Out of the money for the goods only when there is some. */
export const payersFor = (cashAtDoor: boolean, goods: boolean, clients = true) => (Object.keys(FEE_FROM) as FeeFrom[]).filter((k) => (!clients && (k === 'goods' || k === 'client') ? false : k === 'goods' ? cashAtDoor && goods : k !== 'receiver' || cashAtDoor));
/** The same in a business without clients. */
export const payerWords = (k: FeeFrom, clients: boolean) => (clients ? FEE_FROM[k] : k === 'receiver' ? 'The customer, at the door' : 'Paid already');
export const FEE_FROM: Record<FeeFrom, string> = { paid: 'The client, paid already', client: 'The client, later on a bill', receiver: 'The receiver, at the door', goods: 'Out of the money for the goods' };

export interface Collection {
  id: string; shipmentId: string; shipment: string; receiver: string | null; branchId: string; driverId: string | null; who: string; customerPartnerId: string | null; client: string | null; currency: string;
  /** Null while somebody still has to count it without knowing the amount. */
  expected: number | null; collected: number | null; feeKept: number | null; forClient: number | null;
  method: 'cash' | 'transfer'; note: string | null; feeFrom: FeeFrom; status: 'driver' | 'handing' | 'office'; at: string;
  handoverId: string | null; handover: string | null; payoutId: string | null; payout: string | null;
}
export interface CashSummary { currency: string; held: number; holders: number; transfers: number; transferCount: number; clients: number; clientCount: number; waiting: number; short: number; shortCount: number }
export interface Holder { driverId: string | null; carrier: string | null; who: string; currency: string; cash: number; deliveries: number; transfers: number; transferCount: number; since: string | null; short: number }
export interface Client { id: string; client: string; currency: string; ready: number; coming: number; deliveries: number; since: string | null }
export interface CashHandover {
  id: string; number: string; branchId: string; driverId: string | null; who: string; currency: string; status: 'waiting' | 'confirmed' | 'cancelled'; expected: number | null; counted: number | null; short: number; note: string | null;
  countedBy: string; at: string; confirmedBy: string | null; samePerson: boolean; confirmedAt: string | null; deliveries: number;
}
export interface FullCashHandover extends CashHandover {
  collections: Collection[]; settled: { kind: 'paid' | 'let_off'; amount: number; note: string | null; by: string | null; at: string }[];
  you: { first: boolean; confirm: boolean; cancel: boolean; paid: boolean; letOff: boolean };
}
export interface Payout {
  id: string; number: string; customerPartnerId: string; client: string; currency: string; amount: number; method: string; reference: string | null; paidOn: string; note: string | null; deliveries: number; paidBy: string;
  reversedAt: string | null; reversedBy: string | null; reverseReason: string | null;
}
export interface FullPayout extends Payout { collections: Collection[] }

export function HandoverBadge({ handover: h }: { handover: CashHandover }) {
  if (h.status === 'waiting') return <Badge tone="warn">Second count</Badge>;
  if (h.status === 'cancelled') return <Badge>Cancelled</Badge>;
  return h.short > 0 ? <Badge tone="bad">Missing</Badge> : <Badge tone="ok">Counted</Badge>;
}

/** Where the money of one delivery is now. */
export function MoneyBadge({ money: c }: { money: Collection }) {
  if (c.payoutId) return <Badge tone="ok">Paid to the client</Badge>;
  if (c.status === 'office') return c.collected ? <Badge tone="info">In the office</Badge> : <Badge>Nothing paid</Badge>;
  if (c.status === 'handing') return <Badge tone="warn">Being counted</Badge>;
  return c.method === 'transfer' ? <Badge tone="warn">Check the bank</Badge> : <Badge tone="warn">With the rider</Badge>;
}

/** What this user may do. All of it needs seeing prices too. */
export function useCashRights() {
  const s = useSession();
  const view = s.branding.switches.cashAtDoor && s.can('private.prices') && s.can('cash.view');
  return { view, receive: view && s.can('cash.receive'), confirm: view && s.can('cash.confirm'), payout: view && s.can('cash.payout'), forgive: view && s.can('money.correct') };
}
