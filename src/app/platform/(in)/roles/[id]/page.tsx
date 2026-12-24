'use client';
import { useParams, useRouter } from 'next/navigation';
import { RolePage } from '@/components/admin/role-form';
import { usePlatformRolesAt } from '@/components/platform/roles-at';

export default function PlatformRolePage() {
  const { id } = useParams<{ id: string }>();
  return <RolePage key={useRouter().bfcacheId} id={id} at={usePlatformRolesAt()} />;
}
