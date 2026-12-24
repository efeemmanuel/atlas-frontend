/** Sector packs: the sets of features a business starts from. All of them can be changed here. */
'use client';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CatalogMenu } from '@/components/platform/catalog-menu';
import { PackCard } from '@/components/platform/pack-card';
import { usePlatform } from '@/components/platform/session';
import { CatalogError } from '@/components/platform/setup-fields';
import { Feature, Pack, useGet } from '@/components/platform/types';
import { Button, EmptyState, PageHeader, Segmented } from '@/components/ui';

export default function PacksPage() {
  const router = useRouter();
  const { can } = usePlatform();
  const { data: packs, error, reload, set } = useGet<Pack[]>('/platform/packs');
  const features = useGet<Feature[]>('/platform/features');
  const [status, setStatus] = useState<Pack['status']>('active');
  const shown = packs?.filter((p) => p.status === status) ?? [];
  return (
    <div>
      <PageHeader title="Sector packs" subtitle="The features each kind of business starts from" actions={<><Segmented label="Show" value={status} onChange={setStatus} items={[{ value: 'active', label: 'In use' }, { value: 'retired', label: 'Retired' }]} />{can('packs.manage') && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/platform/packs/new')}>New pack</Button>}</>} />
      {!packs || !features.data ? <CatalogError error={error || features.error} /> : shown.length ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {shown.map((p, i) => <PackCard key={p.id} pack={p} index={i} features={features.data!} menu={can('packs.manage') && <CatalogMenu kind="packs" row={p} shown={shown} rows={packs} onRows={set} reload={reload} />} />)}
        </div>
      ) : <div className="panel"><EmptyState title={status === 'active' ? 'No packs yet' : 'Nothing retired'}>{status === 'active' ? 'Make the first one to set businesses up faster.' : 'Packs you retire are kept here. Businesses that have them keep them.'}</EmptyState></div>}
    </div>
  );
}
