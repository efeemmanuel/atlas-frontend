import type { FeeFrom } from '@/components/cash/types';
import type { Address } from '@/components/shipments/types';

/** What a client typed on their own page. Never a price. */
export interface Asked { receiverName: string; receiverPhone: string; address: Address; pickup?: Address; items: { description: string; quantity: number }[]; deliverOn?: string; feeFrom?: FeeFrom; collectGoods?: number; note?: string }
export interface Request { id: string; branchId: string; clientId: string; client: string; details: Asked; at: string }
/** Who pays, in the client's own words. */
export const ASK_FEE: Record<FeeFrom, string> = { paid: 'I pay now', client: 'I pay later, on a bill', receiver: 'The receiver pays at the door', goods: 'Take it out of the money for the goods' };

export interface SellerPage {
  business: { name: string; logoUrl: string | null; brandColor: string | null; phone: string | null; email: string | null; timezone: string; country: string; currency: string };
  client: string;
  today: string;
  deliveries: { id: string; number: string; status: string; receiver: string | null; place: string; dueBy: string | null; deliveredAt: string | null; arrivesAt: string | null; charge: number | null; feeFrom: FeeFrom | null; collectGoods: number | null; rider: string }[];
  requests: { id: string; details: Asked; status: 'waiting' | 'refused'; reason: string | null; at: string }[];
  owes: { total: number; invoices: { number: string; left: number; dueOn: string; late: boolean; token: string | null }[]; notBilled: { amount: number; count: number } };
  collected: { ready: number; coming: number };
  usual: { feeFrom: FeeFrom; pickup: Address | null };
}
