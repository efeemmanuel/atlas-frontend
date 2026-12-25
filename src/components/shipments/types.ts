/** What the shipments API returns, as far as the screens use it. */
import type { FeeFrom } from '@/components/cash/types';
import { daysBack, num } from '@/lib/format';

export const STATUSES = ['draft', 'assigned', 'ready', 'dispatched', 'in_transit', 'delivered', 'delivery_failed', 'returned', 'cancelled'] as const;
type Status = (typeof STATUSES)[number];
const OPEN: Status[] = ['assigned', 'ready', 'dispatched', 'in_transit', 'delivery_failed'];

export interface Address { label?: string | null; line1?: string | null; line2?: string | null; city?: string | null; state?: string | null; latitude?: number | null; longitude?: number | null }
export interface Shipment {
  id: string;
  number: string;
  branchId: string;
  sourceType: 'order' | 'transfer' | 'direct';
  orderId: string | null;
  transferId: string | null;
  /** Direct deliveries: who asked for it and where it is picked up. */
  customerPartnerId: string | null;
  pickupAddress: Address | null;
  originLocationId: string | null;
  destinationAddress: Address | null;
  destinationLocationId: string | null;
  receiverName: string | null;
  receiverPhone: string | null;
  receiverEmail: string | null;
  provision: 'internal' | 'external' | null;
  driverId: string | null;
  routeId: string | null;
  vehicleId: string | null;
  providerName: string | null;
  providerContact: string | null;
  providerReference: string | null;
  /** A rented truck, and who drives it. */
  truckPlate: string | null;
  truckType: string | null;
  truckDriver: string | null;
  truckDriverPhone: string | null;
  truckDriverEmail: string | null;
  /** The user who goes along with the load. */
  followedBy: string | null;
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
  /** What the customer said when asked if somebody can receive it. */
  customerAnswer: 'yes' | 'another_day' | 'wrong_address' | null;
  customerDay: string | null;
  customerNote: string | null;
  /** Direct deliveries: the price, what is collected for the goods, and who pays the price. Null when hidden from this user. */
  charge: number | null;
  collectGoods: number | null;
  feeFrom: FeeFrom | null;
}
export interface ShipmentLine {
  id: string;
  lineNumber: number;
  orderLineId: string | null;
  /** Null on a direct delivery: the description says what it is. */
  productId: string | null;
  description: string | null;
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

/** One row of GET /deliveries. Names are null for people who may not see those records. */
export interface Delivery {
  id: string;
  number: string;
  branchId: string;
  status: Status;
  sourceType: Shipment['sourceType'];
  late: boolean;
  dueBy: string | null;
  deliveredAt: string | null;
  arrivesAt: string | null;
  /** Money to collect at the door. */
  collectAtDoor: number | null;
  receiver: string | null;
  receiverPhone: string | null;
  customer: string | null;
  pickupAddress: Address | null;
  destinationAddress: Address | null;
  destinationName: string | null;
  provider: string | null;
  driverId: string | null;
  driver: string | null;
  vehicle: string | null;
  vehicleType: string | null;
  items: { name: string; unit: string | null; quantity: number }[];
}
export interface Rider { driverId: string; driver: string; vehicleId: string; vehicle: string; vehicleType: string; open: number }
/** "2 Box of shoes, 1 Letter" */
export const itemsText = (items: Delivery['items']) => items.map((i) => `${num(i.quantity)}${i.unit ? ` ${i.unit}` : ''} ${i.name}`).join(', ');

/** Open and past its delivery window (the API works it out the same way, on the UTC date). */
export const isLate = (x: Shipment) => OPEN.includes(x.status) && !!x.expectedDeliveryTo && x.expectedDeliveryTo < daysBack(0);
