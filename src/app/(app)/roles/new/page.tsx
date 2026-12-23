'use client';
import { useRouter } from 'next/navigation';
import { RoleForm } from '@/components/admin/role-form';
import { PageNotFound } from '@/components/ui';
import { useSession } from '@/lib/session';

export default function NewRoleRoute() {
  const router = useRouter();
  if (!useSession().can('roles.manage')) return <PageNotFound />;
  return <RoleForm key={router.bfcacheId} role={null} onClose={() => router.replace('/roles')} onDone={() => router.replace('/roles')} />;
}
