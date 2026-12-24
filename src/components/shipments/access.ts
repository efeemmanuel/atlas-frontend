import { useSession } from '@/lib/session';

/** A shipment is planned from an order, so the user must be able to see orders. */
export function useCanCreateShipments() {
  const s = useSession();
  return s.can('shipments.manage') && s.moduleOn('orders') && s.can('orders.view');
}
