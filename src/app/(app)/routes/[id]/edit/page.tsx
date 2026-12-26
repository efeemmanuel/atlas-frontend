'use client';
import { useParams, useRouter } from 'next/navigation';
import { useGet } from '@/components/platform/types';
import { RouteForm } from '@/components/routes/route-form';
import { FullRoute } from '@/components/routes/types';
import { Notice, PageNotFound, Skeleton } from '@/components/ui';
import { useSession } from '@/lib/session';

export default function EditRouteRoute() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const may = useSession().can('shipments.dispatch');
  const { data, error } = useGet<FullRoute>(may ? `/routes/${id}` : null);
  if (!may) return <PageNotFound />;
  if (error) return <Notice>{error}</Notice>;
  if (!data) return <Skeleton className="h-96 w-full" />;
  if (data.status !== 'planned') return <Notice tone="neutral">{data.number} has already left or was cancelled, so it can&apos;t be changed.</Notice>;
  return <RouteForm key={`${router.bfcacheId}${id}`} route={data} onClose={() => router.replace(`/routes/${id}`)} onSaved={() => router.replace(`/routes/${id}`)} />;
}
