/** The lists that can be filled from a spreadsheet, and who may do it. */
import { useSession } from '@/lib/session';

export type ImportKind = 'customers' | 'drivers' | 'vehicles' | 'employees';

export const IMPORTS: Record<ImportKind, { title: string; path: string; list: string; permissions: string[]; about: string }> = {
  customers: { title: 'Clients', path: '/partners/bulk', list: '/customers', permissions: ['partners.import'], about: 'One business on each row.' },
  drivers: { title: 'Riders', path: '/drivers/bulk', list: '/drivers', permissions: ['drivers.import'], about: 'One rider on each row.' },
  vehicles: { title: 'Vehicles', path: '/vehicles/bulk', list: '/vehicles', permissions: ['vehicles.import'], about: 'One vehicle on each row.' },
  employees: { title: 'Users', path: '/employees/bulk', list: '/employees', permissions: ['employees.import'], about: 'One person on each row. The action column says what to do: invite, activate, deactivate or resend_invite.' },
};

export function useCanImport(kind: ImportKind) {
  const s = useSession();
  return IMPORTS[kind].permissions.every((p) => s.can(p));
}
