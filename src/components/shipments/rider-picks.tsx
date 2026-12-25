/** Drivers already carrying deliveries: one tap gives them another, on the same vehicle. Shows nothing when there are none. */
'use client';
import { useGet } from '@/components/platform/types';
import { Avatar } from '@/components/ui';
import { Rider } from './types';

export function RiderPicks({ chosen, onPick }: { chosen?: string; onPick: (r: Rider) => void }) {
  const { data } = useGet<Rider[]>('/deliveries/riders');
  if (!data?.length) return null;
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-fg">Already carrying deliveries</p>
      <div className="flex flex-wrap gap-2">
        {data.map((r) => {
          const on = chosen === r.driverId;
          return (
            <button key={r.driverId + r.vehicleId} type="button" aria-pressed={on} onClick={() => onPick(r)} className={`flex items-center gap-2 rounded-ctl border px-2.5 py-1.5 text-left text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-brand ${on ? 'border-brand bg-brand-soft' : 'border-edge bg-surface hover:bg-surface-2'}`}>
              <Avatar name={r.driver} size="sm" />
              <span className="text-fg">{r.driver}<span className="block text-xs text-muted">{r.vehicle} · {r.open} to do</span></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
