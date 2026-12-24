import { useSession } from '@/lib/session';

/** Writing an order means picking a branch, customer, products and (with Inventory on) a warehouse. */
export function useCanWriteOrders(permission: 'orders.create' | 'orders.edit' = 'orders.create') {
  const s = useSession();
  return s.can(permission) && s.can('private.prices') && s.can('partners.view') && s.can('products.view') && (!s.moduleOn('inventory') || s.can('locations.view'));
}
