'use client';
import { useSession } from '@/lib/session';
import type { RolesAt } from './role-form';

/** A business's own roles. */
export function useRolesAt(): RolesAt {
  const { can } = useSession();
  return { path: '/roles', permissions: '/permissions', edit: can('roles.manage'), remove: can('roles.delete'), given: 'Employees', example: 'Dispatcher', cantGive: (k) => /^private\.|\.export$/.test(k) && !can(k) };
}
