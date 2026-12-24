'use client';
import { useParams, useRouter } from 'next/navigation';
import { RecipeDetail } from '@/components/recipes/recipe-detail';

export default function RecipeRoute() {
  const { id } = useParams<{ id: string }>();
  return <RecipeDetail key={`${useRouter().bfcacheId}${id}`} id={id} />;
}
