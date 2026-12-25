'use client';
import { useParams, useRouter } from 'next/navigation';
import { PlanForm } from '@/components/platform/plan-form';
import { CatalogError } from '@/components/platform/setup-fields';
import { useCatalog } from '@/components/platform/types';
import { PageNotFound } from '@/components/ui';

export default function EditPlanPage() {
  const { id } = useParams<{ id: string }>();
  const key = useRouter().bfcacheId;
  const { catalog, error } = useCatalog();
  if (!catalog) return <CatalogError error={error} />;
  const plan = catalog.plans.find((p) => p.id === id);
  return plan ? <PlanForm key={key} plan={plan} features={catalog.features} models={catalog.models} /> : <PageNotFound />;
}
