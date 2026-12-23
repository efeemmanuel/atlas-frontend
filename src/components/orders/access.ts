import { useSession } from '@/lib/session';

/** Writing an order means picking a branch, customer, products and (with Inventory on) a warehouse. */
export function useCanWriteOrders() {
  const s = useSession();
  return s.can('orders.create') && s.can('partners.view') && s.can('products.view') && (!s.moduleOn('inventory') || s.can('locations.view'));
}
