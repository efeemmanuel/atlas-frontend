/** The three sector packs. Their name, look and features can be changed; there are always exactly three. */
'use client';
import { Pencil } from 'lucide-react';
import Link from 'next/link';
import { PackCard } from '@/components/platform/pack-card';
import { usePlatform } from '@/components/platform/session';
import { CatalogError } from '@/components/platform/setup-fields';
import { Feature, Model, Pack, useGet } from '@/components/platform/types';
import { PageHeader } from '@/components/ui';

export default function PacksPage() {
  const { can } = usePlatform();
  const { data: packs, error } = useGet<Pack[]>('/platform/packs');
  const features = useGet<Feature[]>('/platform/features');
  const models = useGet<Model[]>('/platform/models');
  return (
    <div>
      <PageHeader title="Sector packs" subtitle="A business has Logistics, Supply chain, or both. Analytics goes on top of either." />
      {!packs || !features.data || !models.data ? <CatalogError error={error || features.error || models.error} /> : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {packs.map((p, i) => (
            <PackCard key={p.id} pack={p} index={i} features={features.data!} kinds={models.data!.filter((m) => m.pack === p.key).map((m) => m.name)} menu={can('packs.manage') && (
              <Link href={`/platform/packs/${p.id}`} aria-label={`Edit ${p.name}`} title="Edit" className="flex h-9 w-9 items-center justify-center rounded-full border border-edge bg-surface text-fg shadow-sm outline-none backdrop-blur hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-fg"><Pencil aria-hidden className="h-4 w-4" /></Link>
            )} />
          ))}
        </div>
      )}
    </div>
  );
}
