/** What the deliveries API returns (it calls a delivery a shipment), as far as the screens use it. */
import type { FeeFrom } from '@/components/cash/types';
import { day, daysBack, num, words } from '@/lib/format';

export const STATUSES = ['draft', 'assigned', 'ready', 'dispatched', 'in_transit', 'delivered', 'delivery_failed', 'returned', 'cancelled'] as const;
type Status = (typeof STATUSES)[number];
/** How a delivery's status is said on screen. It left and it is moving are the same thing to anybody reading. */
const SAID: Record<Status, string> = { draft: 'Waiting', assigned: 'Has a rider', ready: 'Ready to go', dispatched: 'On the road', in_transit: 'On the road', delivered: 'Delivered', delivery_failed: 'Not delivered', returned: 'Brought back', cancelled: 'Cancelled' };
export const statusWords = (s: string) => SAID[s as Status] ?? words(s);
const OPEN: Status[] = ['assigned', 'ready', 'dispatched', 'in_transit', 'delivery_failed'];

export interface Address { label?: string | null; line1?: string | null; line2?: string | null; city?: string | null; state?: string | null; latitude?: number | null; longitude?: number | null }
export interface Shipment {
  id: string;
  number: string;
  branchId: string;
  /** Who asked for it (the client) and where it is picked up. */
  customerPartnerId: string | null;
  pickupAddress: Address | null;
  destinationAddress: Address | null;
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
  /** Somebody from outside: what they drive, and who they are. */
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
  /** What the receiver said when asked if somebody can receive it. */
  customerAnswer: Answer | null;
  customerDay: string | null;
  customerNote: string | null;
  customerPerson: string | null;
  customerPersonPhone: string | null;
  customerBefore: string | null;
  /** The price, what is collected for the goods, and who pays the price. Null when hidden from this user. */
  charge: number | null;
  waitingCharge: number | null;
  collectGoods: number | null;
  feeFrom: FeeFrom | null;
}
export interface ShipmentLine {
  id: string;
  lineNumber: number;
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
  late: boolean;
  dueBy: string | null;
  deliveredAt: string | null;
  arrivesAt: string | null;
  /** Money to collect at the door. */
  collectAtDoor: number | null;
  receiver: string | null;
  receiverPhone: string | null;
  customer: string | null;
  customerId: string | null;
  vehicleId: string | null;
  /** Deliveries the rider brings first; null: not known. */
  stopsBefore: number | null;
  /** What the receiver said about being there. */
  answer: Answer | null;
  pickupAddress: Address | null;
  destinationAddress: Address | null;
  provider: string | null;
  driverId: string | null;
  driver: string | null;
  vehicle: string | null;
  vehicleType: string | null;
  items: { name: string; quantity: number }[];
}
/** Will somebody be there? The receiver says it on their own page. */
export type Answer = 'yes' | 'someone_else' | 'leave_with' | 'before' | 'another_day' | 'wrong_address';
export const ANSWER_SHORT: Record<Answer, string> = { yes: 'Will be there', someone_else: 'Somebody else receives it', leave_with: 'Leave it with somebody', before: 'Leaves soon', another_day: 'Asks for another day', wrong_address: 'Gave another address' };
export interface Rider { driverId: string; driver: string; vehicleId: string; vehicle: string; vehicleType: string; open: number; /** The reasons, in words. */ why: string[]; best: boolean }
/** What is not on the map yet: without the address or the pickup nobody is named, without the branch the distances are missing. */
export type NotOnMap = 'address' | 'pickup' | 'branch';
/** "2 Box of shoes, 1 Letter" */
export const itemsText = (items: Delivery['items']) => items.map((i) => `${num(i.quantity)} ${i.name}`).join(', ');

/** Open and past its delivery window (the API works it out the same way, on the UTC date). */
export const isLate = (x: Shipment) => OPEN.includes(x.status) && !!x.expectedDeliveryTo && x.expectedDeliveryTo < daysBack(0);

/** The days it is expected: "26 Dec", "26 Dec – 28 Dec", "By 28 Dec". */
export function period({ expectedDeliveryFrom: from, expectedDeliveryTo: to }: Pick<Shipment, 'expectedDeliveryFrom' | 'expectedDeliveryTo'>) {
  if (from && to) return from === to ? day(from) : `${day(from)} – ${day(to)}`;
  if (from) return `From ${day(from)}`;
  return to ? `By ${day(to)}` : '—';
}
