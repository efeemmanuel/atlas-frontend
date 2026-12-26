/** Who could best carry a delivery, the best first, with the reasons. The API ranks them; one tap chooses. Names nobody before the address is on the map. */
'use client';
import { withQuery } from '@/components/command/data';
import { useGet } from '@/components/platform/types';
import { Avatar, Badge } from '@/components/ui';
import { useSession } from '@/lib/session';
import { NotOnMap, Rider } from './types';

/** A saved delivery, or the branch, day and places of one that is still being typed. */
export type RiderJob = { shipmentId: string } | { branchId: string; date: string; latitude?: string; longitude?: string; fromLatitude?: string; fromLongitude?: string };

const SAY: Record<NotOnMap, string> = {
  address: 'Enter the address to see who is closest. It needs its place on the map.',
  pickup: 'Put the pickup on the map to see who is closest.',
  branch: 'Put the branch on the map, under Branches, to see how far each rider is.',
};

/** One that is saved has its address already; only the pin is missing. */
const SAVED: Partial<Record<NotOnMap, string>> = {
  address: 'This address is not on the map yet, so Atlas can’t say who is closest. Edit the delivery to put it there.',
  pickup: 'The pickup is not on the map yet, so Atlas can’t say who is closest. Edit the delivery to put it there.',
};

export function RiderPicks({ job, wait, chosen, onPick }: { job: RiderJob; /** Still missing in a form: nothing is asked yet. */ wait?: NotOnMap; chosen?: string; onPick: (r: Rider) => void }) {
  const on = useSession().branding.switches.suggestRiders;
  const { data } = useGet<{ missing: NotOnMap | null; riders: Rider[] }>(wait || !on ? null : withQuery('/deliveries/riders', job as Record<string, string>));
  const missing = wait ?? data?.missing, riders = wait ? [] : data?.riders ?? [];
  const say = missing && (('shipmentId' in job && SAVED[missing]) || SAY[missing]);
  if (!on) return null;
  if (!riders.length) return missing && missing !== 'branch' ? <div><p className="mb-1 text-sm font-medium text-fg">Suggested riders</p><p className="text-sm text-muted">{say}</p></div> : null;
  return (
    <div>
      <p className="text-sm font-medium text-fg">Suggested riders</p>
      <p className="mb-2 mt-0.5 text-xs text-muted">{say || 'The best first. Distances are a guess, from the rider to the pickup.'}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {riders.slice(0, 4).map((r) => {
          const picked = chosen === r.driverId;
          return (
            <button key={r.driverId + r.vehicleId} type="button" aria-pressed={picked} onClick={() => onPick(r)} className={`flex items-start gap-2.5 rounded-ctl border px-3 py-2.5 text-left text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-brand ${picked ? 'border-brand bg-brand-soft' : 'border-edge bg-surface hover:bg-surface-2'}`}>
              <Avatar name={r.driver} size="sm" />
              <span className="min-w-0 flex-1 text-fg">
                <span className="flex flex-wrap items-center gap-x-2">{r.driver}{r.best && <Badge tone="ok">Best fit</Badge>}</span>
                <span className="block text-xs text-muted">{r.vehicle}</span>
                {r.why.map((w, i) => <span key={w} className={`block text-xs ${i ? 'text-muted' : 'text-fg'}`}>{w}</span>)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
