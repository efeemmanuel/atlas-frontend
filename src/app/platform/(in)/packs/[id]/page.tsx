'use client';
import { useParams, useRouter } from 'next/navigation';
import { PackForm } from '@/components/platform/pack-form';
import { CatalogError } from '@/components/platform/setup-fields';
import { useCatalog } from '@/components/platform/types';
import { PageNotFound } from '@/components/ui';

export default function EditPackPage() {
  const { id } = useParams<{ id: string }>();
  const key = useRouter().bfcacheId;
  const { catalog, error } = useCatalog();
  if (!catalog) return <CatalogError error={error} />;
  const pack = catalog.packs.find((p) => p.id === id);
  return pack ? <PackForm key={key} pack={pack} features={catalog.features} models={catalog.models.filter((m) => m.pack === pack.key)} /> : <PageNotFound />;
}
