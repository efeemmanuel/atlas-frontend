'use client';
import { useRouter } from 'next/navigation';
import { RoleForm } from '@/components/admin/role-form';
import { usePlatformRolesAt } from '@/components/platform/roles-at';

export default function NewPlatformRolePage() {
  const router = useRouter();
  const at = usePlatformRolesAt();
  return <RoleForm key={router.bfcacheId} role={null} at={at} onClose={() => router.replace(at.path)} onDone={() => router.replace(at.path)} />;
}
