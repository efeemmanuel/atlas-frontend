'use client';
import { useParams, useRouter } from 'next/navigation';
import { TenantPage } from '@/components/platform/tenant-page';

export default function TenantRoute() {
  const { id } = useParams<{ id: string }>();
  return <TenantPage key={useRouter().bfcacheId} id={id} />;
}
