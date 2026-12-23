/** What the shipments API returns, as far as the screens use it. */
import { daysBack } from '@/lib/format';

export const STATUSES = ['draft', 'assigned', 'ready', 'dispatched', 'in_transit', 'delivered', 'delivery_failed', 'returned', 'cancelled'] as const;
type Status = (typeof STATUSES)[number];
const OPEN: Status[] = ['assigned', 'ready', 'dispatched', 'in_transit', 'delivery_failed'];

export interface Shipment {
  id: string;
  number: string;
  branchId: string;
  sourceType: 'order' | 'transfer';
  orderId: string | null;
  transferId: string | null;
  originLocationId: string | null;
  destinationAddress: { label?: string | null; line1?: string | null; line2?: string | null; city?: string | null; state?: string | null } | null;
  destinationLocationId: string | null;
  receiverName: string | null;
  receiverPhone: string | null;
  receiverEmail: string | null;
  provision: 'internal' | 'external' | null;
  driverId: string | null;
  vehicleId: string | null;
  providerName: string | null;
  providerContact: string | null;
  providerReference: string | null;
  plannedDispatchAt: string | null;
  expectedDeliveryFrom: string | null;
  expectedDeliveryTo: string | null;
  status: Status;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  onTime: boolean | null;
  delayReasonId: string | null;
  delayNote: string | null;
  note: string | null;
}
export interface ShipmentLine {
  id: string;
  lineNumber: number;
  orderLineId: string | null;
  productId: string;
  quantityPlanned: number;
  quantityLoaded: number | null;
  quantityDelivered: number | null;
}
export interface FullShipment extends Shipment {
  late: boolean;
  lines: ShipmentLine[];
  events: { id: string; toStatus: string; actorType: string; note: string | null; occurredAt: string }[];
}
export interface ShipmentReason { id: string; name: string; isActive: boolean }

/** Open and past its delivery window (the API works it out the same way, on the UTC date). */
export const isLate = (x: Shipment) => OPEN.includes(x.status) && !!x.expectedDeliveryTo && x.expectedDeliveryTo < daysBack(0);
