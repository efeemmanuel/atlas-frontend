'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { PlanForm } from '@/components/platform/plan-form';
import { CatalogError } from '@/components/platform/setup-fields';
import { Plan, useGet } from '@/components/platform/types';

export default function NewPlanPage() {
  const { data: plans, error } = useGet<Plan[]>('/platform/plans');
  const key = useRouter().bfcacheId;
  const copy = useSearchParams().get('copy');
  return plans ? <PlanForm key={`${key}${copy}`} from={plans.find((p) => p.id === copy)} /> : <CatalogError error={error} />;
}
