'use client';
import { useParams, useRouter } from 'next/navigation';
import { BatchMatchPage } from '@/components/matching/item-page';

export default function BatchMatchRoute() {
  const { id } = useParams<{ id: string }>();
  return <BatchMatchPage key={useRouter().bfcacheId} id={id} />;
}
