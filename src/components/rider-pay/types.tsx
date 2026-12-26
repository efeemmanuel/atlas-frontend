/** What riders earn for their deliveries, and what they were paid. */
import { useSession } from '@/lib/session';
import { exactMoney } from '@/lib/format';

export type PayHow = 'none' | 'fixed' | 'percent';
export const PAY_HOW: Record<PayHow, string> = { none: 'Not for each delivery (a salary, or outside Atlas)', fixed: 'An amount for each delivery', percent: 'A percentage of the delivery price' };
export interface Rate { how: PayHow; value: number }
export const rateWords = (r: Rate, currency: string) => (r.how === 'none' ? 'Nothing for each delivery' : r.how === 'fixed' ? `${exactMoney(r.value, currency)} for each delivery` : `${r.value}% of the delivery price`);

export interface OwedRider { id: string; who: string; currency: string; owed: number; deliveries: number; unpriced: number; since: string; holds: number; short: number }
export interface RiderPayment {
  id: string; number: string; driverId: string; who: string; currency: string; amount: number; method: string; reference: string | null; paidOn: string; note: string | null; deliveryCount: number; paidBy: string;
  reversedAt: string | null; reversedBy: string | null; reverseReason: string | null;
}
export interface PaidDelivery { id: string; number: string; receiver: string | null; at: string; /** Null: a percentage of a price nobody entered yet. */ amount: number | null }
export interface FullRiderPayment extends RiderPayment { deliveries: PaidDelivery[] }
export interface RiderPayOf { id: string; who: string; currency: string; rate: Rate & { own: boolean; business: Rate }; owed: number; unpriced: number; holds: number; short: number; deliveries: PaidDelivery[]; payments: { data: RiderPayment[]; total: number } }

export function usePayRights() {
  const s = useSession();
  const pay = s.can('cash.payout') && s.can('private.prices');
  return { pay, takeBack: pay && s.can('money.correct') };
}
