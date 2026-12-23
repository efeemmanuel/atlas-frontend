'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { PackForm } from '@/components/platform/pack-form';
import { CatalogError } from '@/components/platform/setup-fields';
import { useCatalog } from '@/components/platform/types';

export default function NewPackPage() {
  const { catalog, error } = useCatalog();
  const key = useRouter().bfcacheId;
  const copy = useSearchParams().get('copy');
  if (!catalog) return <CatalogError error={error} />;
  return <PackForm key={`${key}${copy}`} from={catalog.packs.find((p) => p.id === copy)} features={catalog.features} />;
}
