/** Who could best carry a delivery, the best first, with the reasons. The API ranks them; one tap chooses. Shows nothing when nobody can. */
'use client';
import { withQuery } from '@/components/command/data';
import { useGet } from '@/components/platform/types';
import { Avatar, Badge } from '@/components/ui';
import { Rider } from './types';

/** A saved delivery, or the branch, day and places of one that is still being typed. */
export type RiderJob = { shipmentId: string } | { branchId: string; date: string; latitude?: string; longitude?: string; fromLatitude?: string; fromLongitude?: string };

import { useSession } from '@/lib/session';
export function RiderPicks({ job, chosen, onPick }: { job: RiderJob; chosen?: string; onPick: (r: Rider) => void }) {
  const { data } = useGet<Rider[]>(useSession().branding.switches.suggestRiders ? withQuery('/deliveries/riders', job as Record<string, string>) : null);
  if (!data?.length) return null;
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-fg">Suggested riders</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {data.slice(0, 4).map((r) => {
          const on = chosen === r.driverId;
          return (
            <button key={r.driverId + r.vehicleId} type="button" aria-pressed={on} onClick={() => onPick(r)} className={`flex items-start gap-2.5 rounded-ctl border px-3 py-2.5 text-left text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-brand ${on ? 'border-brand bg-brand-soft' : 'border-edge bg-surface hover:bg-surface-2'}`}>
              <Avatar name={r.driver} size="sm" />
              <span className="min-w-0 flex-1 text-fg">
                <span className="flex flex-wrap items-center gap-x-2">{r.driver}{r.best && <Badge tone="ok">Best fit</Badge>}</span>
                <span className="block text-xs text-muted">{r.vehicle}</span>
                {r.why.map((w) => <span key={w} className="block text-xs text-muted">{w}</span>)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
