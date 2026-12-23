'use client';
import { useRouter } from 'next/navigation';
import { NewTenant } from '@/components/platform/new-tenant';
import { CatalogError } from '@/components/platform/setup-fields';
import { useCatalog } from '@/components/platform/types';

export default function NewTenantPage() {
  const { catalog, error } = useCatalog();
  const key = useRouter().bfcacheId;
  return catalog ? <NewTenant key={key} catalog={catalog} /> : <CatalogError error={error} />;
}
