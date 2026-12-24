/** Plans: price, limits and the features each one allows. */
'use client';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CatalogMenu } from '@/components/platform/catalog-menu';
import { PlanCard } from '@/components/platform/plan-card';
import { usePlatform } from '@/components/platform/session';
import { CatalogError } from '@/components/platform/setup-fields';
import { Feature, Plan, useGet } from '@/components/platform/types';
import { Button, EmptyState, PageHeader, Segmented } from '@/components/ui';

export default function PlansPage() {
  const router = useRouter();
  const { can } = usePlatform();
  const { data: plans, error, reload, set } = useGet<Plan[]>('/platform/plans');
  const features = useGet<Feature[]>('/platform/features');
  const [status, setStatus] = useState<Plan['status']>('active');
  const shown = plans?.filter((p) => p.status === status) ?? [];
  return (
    <div>
      <PageHeader title="Plans" subtitle="What businesses pay, and what they may use" actions={<><Segmented label="Show" value={status} onChange={setStatus} items={[{ value: 'active', label: 'In use' }, { value: 'retired', label: 'Retired' }]} />{can('plans.manage') && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/platform/plans/new')}>New plan</Button>}</>} />
      {!plans || !features.data ? <CatalogError error={error || features.error} /> : shown.length ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {shown.map((p) => <PlanCard key={p.id} plan={p} features={features.data!} menu={can('plans.manage') && <CatalogMenu kind="plans" row={p} shown={shown} rows={plans} onRows={set} reload={reload} />} />)}
        </div>
      ) : <div className="panel"><EmptyState title={status === 'active' ? 'No plans yet' : 'Nothing retired'}>{status === 'active' ? 'A business without a plan has no price and no limits. Make the first plan when you are ready.' : 'Plans you retire are kept here. Businesses that have them keep them.'}</EmptyState></div>}
    </div>
  );
}
