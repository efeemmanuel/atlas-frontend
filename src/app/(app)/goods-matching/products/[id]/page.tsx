'use client';
import { useParams, useRouter } from 'next/navigation';
import { ProductMatchPage } from '@/components/matching/item-page';

export default function ProductMatchRoute() {
  const { id } = useParams<{ id: string }>();
  return <ProductMatchPage key={useRouter().bfcacheId} id={id} />;
}
