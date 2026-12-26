'use client';
import { useRouter } from 'next/navigation';
import { NewTenant } from '@/components/platform/new-tenant';
import { CatalogError } from '@/components/platform/setup-fields';
import { Plan, useGet } from '@/components/platform/types';

export default function NewTenantPage() {
  const { data: plans, error } = useGet<Plan[]>('/platform/plans');
  const key = useRouter().bfcacheId;
  return plans ? <NewTenant key={key} plans={plans} /> : <CatalogError error={error} />;
}
