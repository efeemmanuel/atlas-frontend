import type { Step } from '@/components/map/drive';
import type { FeeFrom } from '@/components/cash/types';
import type { Address } from '@/components/shipments/types';

/** What a client typed on their own page. Never a price. */
export interface Asked { receiverName: string; receiverPhone: string; address: Address; pickup?: Address; items: { description: string; quantity: number }[]; deliverOn?: string; feeFrom?: FeeFrom; collectGoods?: number; note?: string }
export interface Request { id: string; branchId: string; clientId: string; client: string; details: Asked; at: string }
/** Who pays, in the client's own words. */
export const ASK_FEE: Record<FeeFrom, string> = { paid: 'I pay now', client: 'I pay later, on a bill', receiver: 'The receiver pays at the door', goods: 'Take it out of the money for the goods' };

export interface ClientBusiness { name: string; logoUrl: string | null; brandColor: string | null; phone: string | null; email: string | null; timezone: string; country: string; currency: string }
interface Spot { latitude: number; longitude: number }
export interface ClientDelivery {
  id: string; number: string; status: string; receiver: string | null; place: string; dueBy: string | null; sentAt: string | null; deliveredAt: string | null; endedAt: string | null; rider: string; vehicleType: string | null;
  /** How it was handed over, in words. */
  how: string | null;
  /** Only today's, and only while it is under way. The code only when the client passes it on. */
  arrivesAt?: string | null; code?: string | null; today?: boolean; position?: (Spot & { heading: number | null; recent?: Step[] | null; seenAt: string }) | null; destination?: Spot | null;
}
export interface SellerPage {
  /** What the business has switched on. */
  may: { send: boolean; share: boolean; cash: boolean };
  business: ClientBusiness;
  client: string;
  today: string;
  /** With the code. Otherwise the link shows today only, until `openUntil`. */
  signed: boolean;
  openUntil: string | null;
  counts: { all: number; onTheWay: number; delivered: number; failed: number; collected: number };
  deliveries: ClientDelivery[];
  requests: { id: string; details: Asked; status: 'waiting' | 'refused'; reason: string | null; at: string }[];
  /** Null until they sign in. */
  money: { owes: { total: number; invoices: { number: string; left: number; dueOn: string; late: boolean; token: string | null }[]; notBilled: { amount: number; count: number } }; collected: { ready: number; coming: number } } | null;
  usual: { feeFrom: FeeFrom; pickup: Address | null };
}
export type ClientPageAnswer = SellerPage | { signIn: true; business: ClientBusiness };
