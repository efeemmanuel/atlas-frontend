'use client';
import { useParams, useRouter } from 'next/navigation';
import { EmployeeDetail } from '@/components/admin/employee-detail';

export default function EmployeeDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return <EmployeeDetail key={useRouter().bfcacheId} id={id} />;
}
