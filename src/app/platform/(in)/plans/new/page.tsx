'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { PlanForm } from '@/components/platform/plan-form';
import { CatalogError } from '@/components/platform/setup-fields';
import { useCatalog } from '@/components/platform/types';

export default function NewPlanPage() {
  const { catalog, error } = useCatalog();
  const key = useRouter().bfcacheId;
  const copy = useSearchParams().get('copy');
  if (!catalog) return <CatalogError error={error} />;
  return <PlanForm key={`${key}${copy}`} from={catalog.plans.find((p) => p.id === copy)} features={catalog.features} models={catalog.models} />;
}
