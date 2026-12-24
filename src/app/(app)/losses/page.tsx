'use client';
import { LossesPage } from '@/components/losses/losses-page';
import { useSession } from '@/lib/session';

export default function LossesRoute() {
  return <LossesPage key={useSession().branchId} />;
}
