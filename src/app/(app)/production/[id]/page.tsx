'use client';
import { useParams, useRouter } from 'next/navigation';
import { ProductionDetail } from '@/components/production/production-detail';

export default function ProductionDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return <ProductionDetail key={useRouter().bfcacheId} id={id} />;
}
