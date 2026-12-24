'use client';
import { CountsPage } from '@/components/counts/counts-page';
import { useSession } from '@/lib/session';

export default function StockCountsRoute() {
  return <CountsPage key={useSession().branchId} />;
}
