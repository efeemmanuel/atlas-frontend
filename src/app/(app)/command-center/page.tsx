/**
 * Command center: the fleet on one map, refreshed every 30 seconds.
 * Positions come from shipment updates that carried a location (no GPS feed yet).
 */
'use client';
import { MapPin, Navigation, PauseCircle, RefreshCw, Truck } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CcLocation, CcVehicle } from '@/components/fleet/command-map';
import { Badge, Notice, PageHeader, Panel, QuickFilters, SearchBox, StatCard, StatStrip } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, words } from '@/lib/format';
import { useSession } from '@/lib/session';

const CommandMap = dynamic(() => import('@/components/fleet/command-map').then((m) => m.CommandMap), { ssr: false });
const EVERY = 30_000;

export default function CommandCenterPage() {
  const s = useSession();
  const [data, setData] = useState<{ vehicles: CcVehicle[]; locations: CcLocation[] }>();
  const [error, setError] = useState('');
  const [at, setAt] = useState<Date>();
  const [q, setQ] = useState('');
  const [chip, setChip] = useState('');
  const [focus, setFocus] = useState<string | null>(null);

  const load = useCallback(() => {
    api<{ vehicles: CcVehicle[]; locations: CcLocation[] }>(`/vehicles/command-center${s.branchId ? `?branchId=${s.branchId}` : ''}`)
      .then((d) => { setData(d); setError(''); setAt(new Date()); })
      .catch((e) => setError(e.message));
  }, [s.branchId]);

  useEffect(() => {
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, EVERY);
    return () => clearInterval(t);
  }, [load]);

  const all = useMemo(() => data?.vehicles ?? [], [data]);
  const count = (k: string) => all.filter((v) => v.availability === k).length;
  const located = all.filter((v) => v.position).length;
  const shown = all.filter(
    (v) =>
      (!chip || (chip === 'no_position' ? !v.position : v.availability === chip)) &&
      (!q || `${v.registration} ${v.code} ${v.name ?? ''} ${v.driverName ?? ''} ${v.shipment?.number ?? ''}`.toLowerCase().includes(q.toLowerCase())),
  );
  const pick = useCallback((id: string) => setFocus(id), []);

  return (
    <div>
      <PageHeader
        title="Command center"
        subtitle="Your fleet on the map"
        actions={
          <button type="button" onClick={load} className="flex items-center gap-2 rounded-ctl border border-line px-3 py-2 text-xs text-muted hover:text-fg">
            <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-ok" /></span>
            {at ? `Updated ${at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'Loading'}
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        }
      />
      <StatStrip>
        <StatCard label="On a trip" value={data ? count('on_trip') : '—'} hint="Out on shipments now" icon={<Navigation />} />
        <StatCard label="Available" value={data ? count('available') : '—'} hint="Ready for the next trip" icon={<Truck />} />
        <StatCard label="Unavailable" value={data ? count('unavailable') : '—'} hint="Off the road" icon={<PauseCircle />} tone={count('unavailable') ? 'warn' : undefined} />
        <StatCard label="On the map" value={data ? `${located}/${all.length}` : '—'} hint="Have a reported position" icon={<MapPin />} />
      </StatStrip>
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Panel pad={false}>
          <div className="h-[calc(100vh-330px)] min-h-[420px]">
            <CommandMap vehicles={all} locations={data?.locations ?? []} focus={focus} onPick={pick} />
          </div>
          <div className="flex flex-wrap gap-4 border-t border-line px-4 py-2.5 text-[11px] text-muted">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#3b82f6]" />On a trip</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#22c55e]" />Available</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#94a3b8]" />Unavailable</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rotate-45 bg-[#3b82f6]" />Delivery address</span>
            <span className="flex items-center gap-1.5"><span className="rounded bg-[#111827] px-1 text-[9px] font-semibold text-white">LOC</span>Location</span>
            <span className="ml-auto">Positions come from drivers’ shipment updates. Live GPS comes later.</span>
          </div>
        </Panel>

        <Panel pad={false} className="flex max-h-[calc(100vh-280px)] min-h-[420px] flex-col">
          <div className="p-4 pb-3"><SearchBox value={q} onChange={setQ} placeholder="Registration, driver or shipment" /></div>
          <QuickFilters
            value={chip}
            onChange={setChip}
            items={[
              { value: '', label: 'All', count: data ? all.length : null },
              { value: 'on_trip', label: 'On a trip', count: data ? count('on_trip') : null, tone: 'info' },
              { value: 'available', label: 'Available', count: data ? count('available') : null },
              { value: 'unavailable', label: 'Unavailable', count: data ? count('unavailable') : null, tone: 'warn' },
              { value: 'no_position', label: 'Not on map', count: data ? all.length - located : null },
            ]}
          />
          <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto border-t border-line">
            {data && shown.length === 0 && <li className="p-6 text-center text-sm text-muted">No vehicles match.</li>}
            {shown.map((v) => (
              <li key={v.id}>
                <button
                  type="button"
                  disabled={!v.position}
                  onClick={() => setFocus(v.id)}
                  className={`w-full px-4 py-3 text-left transition enabled:hover:bg-surface-2 ${focus === v.id ? 'bg-surface-2' : ''}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-medium text-fg">{v.registration}</span>
                    <Badge status={v.availability}>{words(v.availability)}</Badge>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted">{[v.name, v.driverName].filter(Boolean).join(' · ') || v.code}</span>
                  {v.shipment && (
                    <span className="mt-1 block truncate text-xs text-fg">
                      <Link href={`/shipments/${v.shipment.id}`} onClick={(e) => e.stopPropagation()} className="font-medium hover:underline">{v.shipment.number}</Link>
                      {' · '}{words(v.shipment.status)}{v.shipment.receiverName ? ` · ${v.shipment.receiverName}` : ''}
                    </span>
                  )}
                  <span className="mt-1 block text-[11px] text-muted">{v.position ? `Last seen ${ago(v.position.at)}` : 'No position reported yet'}</span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
