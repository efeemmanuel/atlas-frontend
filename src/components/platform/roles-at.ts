'use client';
import type { RolesAt } from '@/components/admin/role-form';
import { usePlatform } from './session';

/** The roles of the people who run Atlas. */
export function usePlatformRolesAt(): RolesAt {
  const { admin, can } = usePlatform();
  return { path: '/platform/roles', permissions: '/platform/permissions', edit: can('team.roles'), remove: can('team.roles'), given: 'Team', example: 'Finance', mine: admin.can };
}
