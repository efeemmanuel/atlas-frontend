/**
 * TV mode, for a screen on the office wall: it moves by itself between the whole map and each vehicle on the road,
 * those that need attention first, and keeps the screen awake where the browser allows it.
 */
'use client';
import { X } from 'lucide-react';
import { ReactNode, useEffect, useState } from 'react';
import type { Place } from '@/components/map/map-view';
import { useSession } from '@/lib/session';
import { FleetItem, inTrouble } from './data';
import { Numbers, useFigures } from './panels';
import { VehicleCard } from './vehicles';

const EACH = 12_000;
const MOST = 8;

export function Tv({ items, figures, map, sos, onExit }: { /** An SOS, over everything. */ sos?: ReactNode; items: FleetItem[]; figures: ReturnType<typeof useFigures>; map: (at: { picked: string | null; focus: Place | null; fit: number }) => ReactNode; onExit: () => void }) {
  const s = useSession();
  const [turn, setTurn] = useState(0);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const a = setInterval(() => setTurn((n) => n + 1), EACH);
    const b = setInterval(() => setNow(new Date()), 1000);
    return () => {
      clearInterval(a);
      clearInterval(b);
    };
  }, []);
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let gone = false;
    const ask = () => {
      if (!document.hidden) navigator.wakeLock?.request('screen').then((l) => (gone ? void l.release() : (lock = l)), () => null);
    };
    ask();
    document.addEventListener('visibilitychange', ask); // the browser lets go when the tab is hidden
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', ask);
      void lock?.release();
    };
  }, []);

  const shown = items.filter((i) => i.position && (inTrouble(i) || i.state === 'on_road')).slice(0, MOST);
  const at = turn % (shown.length + 1);
  const item = at ? shown[at - 1] : null;
  return (
    <div className="relative h-full overflow-hidden rounded-panel">
      {map({ picked: item?.id ?? null, focus: item ? { lat: item.position!.latitude, lng: item.position!.longitude } : null, fit: Math.floor(turn / (shown.length + 1)) })}
      <div className="panel solid absolute inset-x-4 top-4 z-10 flex items-center gap-10 px-7 py-4">
        <div className="shrink-0">
          <p className="text-lg text-muted">{s.branding.name}</p>
          <p className="text-5xl font-semibold leading-tight tracking-tight tabular-nums text-fg">{new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone: s.branding.timezone }).format(now)}</p>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden"><Numbers figures={figures} big /></div>
        <button type="button" onClick={onExit} aria-label="Leave TV mode" title="Leave TV mode (Esc)" className="self-start rounded-ctl p-2 text-muted opacity-50 outline-none hover:bg-surface-2 hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand"><X className="h-5 w-5" /></button>
      </div>
      {sos && <div className="absolute inset-x-4 top-36 z-20">{sos}</div>}
      <div className="absolute inset-x-4 bottom-6 z-10 flex flex-col items-center gap-3">
        {item && <VehicleCard key={item.id} item={item} big />}
        {shown.length > 0 && <div aria-hidden className="panel solid flex gap-2 !rounded-full px-3 py-2">{[null, ...shown].map((i, k) => <span key={i?.id ?? 'all'} className={`h-2 rounded-full transition-all ${k === at ? 'w-6 bg-brand' : 'w-2 bg-muted/40'}`} />)}</div>}
      </div>
    </div>
  );
}
