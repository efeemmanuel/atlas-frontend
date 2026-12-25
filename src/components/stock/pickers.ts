/** How stock screens search for products, locations and suppliers in a SearchSelect. */
import { useSearchParams } from 'next/navigation';
import type { Option } from '@/components/ui';
import { useSession } from '@/lib/session';

export interface ProductOption extends Option {
  isBatchTracked: boolean;
  hasExpiry: boolean;
  unitCode: string;
}

export const toProduct = (p: any): ProductOption => ({ id: p.id, label: p.name, note: `${p.sku} · ${p.unitCode}`, isBatchTracked: p.isBatchTracked, hasExpiry: p.hasExpiry, unitCode: p.unitCode });
export const toPlace = (x: { id: string; name: string; code: string }): Option => ({ id: x.id, label: x.name, note: x.code });

export const productsUrl = (q: string) => `/products?search=${q}`;
export const activeProductsUrl = (q: string) => `/products?status=active&search=${q}`;
/** Locations of the branch picked in the top bar ('' = all my branches). */
export const locationsUrl = (branchId: string, activeOnly = false) => (q: string) => `/locations?q=${q}${activeOnly ? '&status=active' : ''}${branchId ? `&branchId=${branchId}` : ''}`;
/** For a process: names only, also for people who may not open the warehouses themselves. */
export const processPlacesUrl = (branchId: string, mine = false) => (q: string) => `/process-runs/places?q=${q}${mine ? '&mine=true' : ''}${branchId ? `&branchId=${branchId}` : ''}`;
export const suppliersUrl = (q: string) => `/partners?role=supplier&q=${q}`;
export const activeSuppliersUrl = (q: string) => `/partners?role=supplier&status=active&q=${q}`;

/** Opens a "new" page with the list's location already chosen: startAt writes it in the address, useStartAt reads it. */
export const startAt = (l: Option | null) => (l ? `?${new URLSearchParams({ location: l.id, name: l.label })}` : '');
export function useStartAt(): Option | null {
  const params = useSearchParams();
  const id = params.get('location');
  return id ? { id, label: params.get('name') ?? 'Chosen warehouse' } : null;
}

/** Goods come in and are put right in one step only where no process or separate record does it: there one counts and another approves. */
export function usePlainStock() {
  const s = useSession();
  return s.moduleOn('inventory') && !s.moduleOn('plans') && !s.moduleOn('stock_records');
}

/** Receipts and adjustments need a location and products, so the user must be able to see both. */
const useCanWrite = (permission: string) => {
  const s = useSession();
  return s.can(permission) && s.can('locations.view') && s.can('products.view');
};
export const useCanWriteReceipts = () => useCanWrite('inventory.receive');
export const useCanAdjust = () => useCanWrite('inventory.adjust');
export const useCanOpenStock = () => useCanWrite('inventory.opening');
