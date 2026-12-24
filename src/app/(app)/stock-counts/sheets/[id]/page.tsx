'use client';
import { useParams, useRouter } from 'next/navigation';
import { CountPage } from '@/components/counts/count-page';

export default function StockCountRoute() {
  const { id } = useParams<{ id: string }>();
  return <CountPage key={useRouter().bfcacheId} id={id} />;
}
