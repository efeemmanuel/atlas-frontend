/** What the orders API returns (GET /orders and /orders/:id), as far as the screens use it. */
import { day } from '@/lib/format';

export const STATUSES = ['draft', 'confirmed', 'processing', 'partially_fulfilled', 'fulfilled', 'cancelled'] as const;

/** A customer, product or location, for showing its name. Only products have a unit and a price. */
export interface Named {
  id: string;
  name: string;
  unitCode?: string;
  price?: number | null;
}

export interface Order {
  id: string;
  number: string;
  branchId: string;
  customerPartnerId: string;
  deliveryAddress: { label: string | null; line1: string; line2: string | null; city: string | null; state: string | null };
  deliveryContactName: string | null;
  deliveryContactPhone: string | null;
  orderDate: string;
  expectedDeliveryFrom: string | null;
  expectedDeliveryTo: string | null;
  currency: string;
  /** Null for people who may not see prices. */
  total: number | null;
  status: (typeof STATUSES)[number];
  customerReference: string | null;
  note: string | null;
  cancelReason: string | null;
  discountStatus: 'none' | 'waiting' | 'approved' | 'refused';
}

export interface OrderLine {
  id: string;
  lineNumber: number;
  productId: string;
  shipFromLocationId: string | null;
  quantity: number;
  unitPrice: number | null;
  /** The product's own price when it was saved. */
  listPrice: number | null;
  lineTotal: number | null;
  quantityShipped: number;
  quantityDelivered: number;
}

export interface FullOrder extends Order {
  /** Set when it sells below the price. */
  discount?: { status: 'waiting' | 'approved' | 'refused'; by: string | null; at: string | null; note: string | null; pricedBy: string | null; discountAmount: number | null; unpriced: number; canDecide: boolean } | null;
  lines: OrderLine[];
  history: { id: string; toStatus: string; note: string | null; changedAt: string }[];
}

/** The expected delivery dates in words. */
export function period(o: Pick<Order, 'expectedDeliveryFrom' | 'expectedDeliveryTo'>) {
  const { expectedDeliveryFrom: from, expectedDeliveryTo: to } = o;
  if (from && to) return from === to ? day(from) : `${day(from)} – ${day(to)}`;
  if (from) return `From ${day(from)}`;
  return to ? `By ${day(to)}` : '—';
}
