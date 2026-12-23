/** The lists that can be filled from a spreadsheet, and who may do it. */
import { useSession } from '@/lib/session';

export type ImportKind = 'products' | 'customers' | 'suppliers' | 'drivers' | 'vehicles' | 'employees';

export const IMPORTS: Record<ImportKind, { title: string; path: string; list: string; permissions: string[]; about: string }> = {
  products: { title: 'Products', path: '/products/bulk', list: '/products', permissions: ['products.create'], about: 'One product on each row.' },
  customers: { title: 'Customers', path: '/partners/bulk', list: '/customers', permissions: ['partners.create'], about: 'One business on each row. The is_customer and is_supplier columns say which it is; it can be both.' },
  suppliers: { title: 'Suppliers', path: '/partners/bulk', list: '/suppliers', permissions: ['partners.create'], about: 'One business on each row. The is_customer and is_supplier columns say which it is; it can be both.' },
  drivers: { title: 'Drivers', path: '/drivers/bulk', list: '/drivers', permissions: ['drivers.manage'], about: 'One driver on each row.' },
  vehicles: { title: 'Vehicles', path: '/vehicles/bulk', list: '/vehicles', permissions: ['vehicles.manage'], about: 'One vehicle on each row.' },
  employees: { title: 'Employees', path: '/employees/bulk', list: '/employees', permissions: ['employees.invite', 'employees.deactivate'], about: 'One person on each row. The action column says what to do: invite, activate, deactivate or resend_invite.' },
};

export function useCanImport(kind: ImportKind) {
  const s = useSession();
  return IMPORTS[kind].permissions.every((p) => s.can(p));
}
