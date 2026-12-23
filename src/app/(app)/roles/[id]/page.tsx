'use client';
import { useParams, useRouter } from 'next/navigation';
import { RolePage } from '@/components/admin/role-form';

export default function RolePageRoute() {
  const { id } = useParams<{ id: string }>();
  return <RolePage key={useRouter().bfcacheId} id={id} />;
}
