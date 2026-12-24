'use client';
import { useParams, useRouter } from 'next/navigation';
import { useRolesAt } from '@/components/admin/roles-at';
import { RolePage } from '@/components/admin/role-form';

export default function RolePageRoute() {
  const { id } = useParams<{ id: string }>();
  return <RolePage key={useRouter().bfcacheId} id={id} at={useRolesAt()} />;
}
