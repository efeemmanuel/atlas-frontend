'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useGet } from '@/components/platform/types';
import { RecipeForm } from '@/components/recipes/recipe-form';
import { Recipe } from '@/components/recipes/types';
import { Notice, Skeleton } from '@/components/ui';

export default function NewRecipeRoute() {
  const router = useRouter();
  const from = useSearchParams().get('from');
  const { data, error } = useGet<Recipe>(from ? `/recipes/${from}` : null);
  if (error) return <Notice>{error}</Notice>;
  if (from && !data) return <Skeleton className="h-64 w-full" />;
  return <RecipeForm key={`${router.bfcacheId}${from}`} from={from ? data! : null} onClose={() => router.replace(from ? `/recipes/${from}` : '/recipes')} onSaved={(id) => router.replace(`/recipes/${id}`)} />;
}
