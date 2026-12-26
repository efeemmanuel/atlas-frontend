'use client';
import { useParams, useRouter } from 'next/navigation';
import { KindForm } from '@/components/platform/kind-form';
import { CatalogError } from '@/components/platform/setup-fields';
import { useCatalog } from '@/components/platform/types';
import { PageNotFound } from '@/components/ui';

export default function EditKindPage() {
  const { id, kind } = useParams<{ id: string; kind: string }>();
  const key = useRouter().bfcacheId;
  const { catalog, error } = useCatalog();
  if (!catalog) return <CatalogError error={error} />;
  const pack = catalog.packs.find((p) => p.id === id), model = catalog.models.find((m) => m.key === kind && m.pack === pack?.key);
  return pack && model ? <KindForm key={`${key}${kind}`} pack={pack} kind={model} features={catalog.features} /> : <PageNotFound />;
}
