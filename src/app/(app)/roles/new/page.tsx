'use client';
import { useRouter } from 'next/navigation';
import { useRolesAt } from '@/components/admin/roles-at';
import { RoleForm } from '@/components/admin/role-form';
import { PageNotFound } from '@/components/ui';

export default function NewRoleRoute() {
  const router = useRouter();
  const at = useRolesAt();
  if (!at.edit) return <PageNotFound />;
  return <RoleForm key={router.bfcacheId} role={null} at={at} onClose={() => router.replace('/roles')} onDone={() => router.replace('/roles')} />;
}
