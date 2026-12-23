/** How stock screens search for products, locations and suppliers in a SearchSelect. */
import type { Option } from '@/components/ui';

export interface ProductOption extends Option {
  isBatchTracked: boolean;
  hasExpiry: boolean;
  unitCode: string;
}

export const toProduct = (p: any): ProductOption => ({ id: p.id, label: p.name, note: `${p.sku} · ${p.unitCode}`, isBatchTracked: p.isBatchTracked, hasExpiry: p.hasExpiry, unitCode: p.unitCode });
export const toPlace = (x: { id: string; name: string; code: string }): Option => ({ id: x.id, label: x.name, note: x.code });

export const productsUrl = (q: string) => `/products?limit=20&search=${q}`;
export const activeProductsUrl = (q: string) => `/products?status=active&limit=20&search=${q}`;
/** Locations of the branch picked in the top bar ('' = all my branches). */
export const locationsUrl = (branchId: string, activeOnly = false) => (q: string) => `/locations?limit=20${activeOnly ? '&status=active' : ''}${branchId ? `&branchId=${branchId}` : ''}&q=${q}`;
export const suppliersUrl = (q: string) => `/partners?role=supplier&limit=20&q=${q}`;
export const activeSuppliersUrl = (q: string) => `/partners?role=supplier&status=active&limit=20&q=${q}`;
