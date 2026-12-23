/** Screens not built yet (they arrive module by module). */
'use client';
import { Model } from '@/components/three/lazy';
import { EmptyState } from '@/components/ui';
import { useSession } from '@/lib/session';

export default function NotYet() {
  const s = useSession();
  return (
    <div className="panel">
      <EmptyState art={<Model kind="parcel" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="Coming soon">
        This screen is being built and arrives in a later phase.
      </EmptyState>
    </div>
  );
}
