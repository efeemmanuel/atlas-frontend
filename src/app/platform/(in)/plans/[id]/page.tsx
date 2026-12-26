'use client';
import { useParams, useRouter } from 'next/navigation';
import { PlanForm } from '@/components/platform/plan-form';
import { CatalogError } from '@/components/platform/setup-fields';
import { Plan, useGet } from '@/components/platform/types';
import { PageNotFound } from '@/components/ui';

export default function EditPlanPage() {
  const { id } = useParams<{ id: string }>();
  const key = useRouter().bfcacheId;
  const { data: plans, error } = useGet<Plan[]>('/platform/plans');
  if (!plans) return <CatalogError error={error} />;
  const plan = plans.find((p) => p.id === id);
  return plan ? <PlanForm key={key} plan={plan} /> : <PageNotFound />;
}
