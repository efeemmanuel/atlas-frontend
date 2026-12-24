/** Drivers, vehicles and roads: how trips really went, by the vehicles' own positions. */
'use client';
import { useState } from 'react';
import { WeekHours } from '@/components/charts';
import { span, withQuery } from '@/components/command/data';
import { ExportButton } from '@/components/exports/export-button';
import { MapView } from '@/components/map/lazy';
import { useGet } from '@/components/platform/types';
import { DataTable, EmptyState, Notice, Panel, Skeleton, StatCard, StatStrip, Tabs } from '@/components/ui';
import { money, num } from '@/lib/format';
import { useSession } from '@/lib/session';
import { hourText, pct, RoadPlace, Roads, TabProps, Trip, useFigure } from './types';

const FEW = 5;
const rate = (t: Pick<Trip, 'onTime' | 'late'>) => (t.onTime + t.late >= FEW ? t.onTime / (t.onTime + t.late) : null);
const Few = () => <span className="text-xs text-muted">too few trips</span>;

export function FleetTab({ d, filters }: TabProps) {
  const cur = useSession().branding.currency;
  const { card } = useFigure();
  const s = useSession();
  const [of, setOf] = useState<'drivers' | 'vehicles'>(s.can('drivers.view') ? 'drivers' : 'vehicles');
  const { data, error, loading } = useGet<Record<'drivers' | 'vehicles', Trip[]>>(withQuery('/analytics/fleet', filters));
  const rows = data?.[of];
  const costs = rows?.some((r) => r.deliveryCosts !== undefined), short = of === 'drivers' && rows?.some((r) => r.missing);
  const spent = (r: Trip) => (r.deliveryCosts ?? 0) + (r.service ?? 0);
  const each = d.now.deliveryCosts !== undefined && (d.now.delivered ?? 0) >= FEW ? d.now.deliveryCosts / d.now.delivered! : null;
  const tabs = (['drivers', 'vehicles'] as const).filter((x) => s.can(`${x}.view`));
  return (
    <div className="space-y-4">
      <StatStrip>
        {d.now.delivered !== undefined && <><StatCard {...card(d, 'delivered')} /><StatCard {...card(d, 'late')} hint={d.now.delivered ? `${pct((d.now.late ?? 0) / d.now.delivered)} of the deliveries` : undefined} /><StatCard {...card(d, 'failed')} /></>}
        {each !== null && <StatCard label="Cost of one delivery" about="All delivery costs of this period, divided by the deliveries made." value={money(each, cur)} hint={(d.before.delivered ?? 0) >= FEW ? `was ${money((d.before.deliveryCosts ?? 0) / d.before.delivered!, cur)}` : undefined} />}
      </StatStrip>
      {tabs.length > 0 && (
        <Panel pad={false} title="By their trips" action={<ExportButton list="analytics-trips" filters={{ ...filters, of }} count={rows?.length} />}>
          <div className="px-4 pb-3 sm:px-5"><Tabs value={of} onChange={setOf} items={tabs.map((x) => ({ value: x, label: x === 'drivers' ? 'Drivers' : 'Vehicles' }))} /></div>
          {error ? <div className="p-5"><Notice>{error}</Notice></div> : (
            <DataTable<Trip>
              rows={rows} loading={loading} rowKey={(r) => r.id} rowHref={(r) => `/${of}/${r.id}`}
              columns={[
                { key: 'name', header: of === 'drivers' ? 'Driver' : 'Vehicle', cell: (r) => r.name },
                { key: 'trips', header: 'Trips', align: 'right', cell: (r) => <>{num(r.trips)}{r.failed > 0 && <span className="block text-xs text-bad">{num(r.failed)} failed</span>}</> },
                { key: 'on', header: 'On time', align: 'right', cell: (r) => { const x = rate(r); return x === null ? <Few /> : <span className={x < 0.8 ? 'text-warn' : ''}>{pct(x)}</span>; } },
                { key: 'minutes', header: 'A usual trip', align: 'right', cell: (r) => (r.minutes === null ? '—' : span(r.minutes)) },
                { key: 'km', header: 'Driven', align: 'right', cell: (r) => (r.km ? `${num(Math.round(r.km))} km` : '—') },
                { key: 'kmh', header: 'Speed', align: 'right', cell: (r) => (r.kmh ? `${Math.round(r.kmh)} km/h` : '—') },
                { key: 'still', header: 'Standing still', about: 'How much of the time on trips the vehicle did not move, going by its position.', align: 'right', cell: (r) => (r.still === null ? '—' : pct(r.still)) },
                ...(costs ? [{ key: 'cost', header: of === 'vehicles' ? 'Costs and service' : 'Costs', align: 'right' as const, cell: (r: Trip) => <>{money(spent(r), cur)}{!!r.km && r.km >= 1 && spent(r) > 0 && <span className="block text-xs text-muted">{money(spent(r) / r.km, cur)} a km</span>}</> }] : []),
                ...(short ? [{ key: 'missing', header: 'Short on arrival', align: 'right' as const, cell: (r: Trip) => <>{num(r.missing ?? 0)}{!!r.missingValue && <span className="block text-xs text-muted">{money(r.missingValue, cur)}</span>}</> }] : []),
              ]}
              empty={<EmptyState title="No finished trips in this period">Trips appear here once they are delivered.</EmptyState>}
            />
          )}
          <p className="border-t border-line px-5 py-3 text-xs text-muted">Distance and speed come from the positions the phones sent. Goods that were short say what was counted at the door, not who is to blame.</p>
        </Panel>
      )}
    </div>
  );
}

/** Redder is slower than the same road at its best hour. */
const RoadPin = ({ p, on }: { p: RoadPlace; on: boolean }) => (
  <span className={`flex h-9 min-w-9 items-center justify-center rounded-full border-2 px-1 text-[11px] font-semibold tabular-nums shadow ${on ? 'border-fg' : 'border-surface'} ${(p.slow ?? 0) >= 0.4 ? 'bg-bad text-bg' : (p.slow ?? 0) >= 0.2 ? 'bg-warn text-bg' : 'bg-surface text-fg'}`}>{Math.round(p.kmh)}</span>
);

export function RoadsTab({ filters }: TabProps) {
  const { data: r, error } = useGet<Roads>(withQuery('/analytics/roads', filters));
  const [at, setAt] = useState<string>();
  if (error) return <Notice>{error}</Notice>;
  if (!r) return <Panel><Skeleton className="h-96 w-full" /></Panel>;
  const id = (p: RoadPlace) => `${p.lat}|${p.lng}`;
  const name = (p: RoadPlace) => (p.area ? `Near ${p.area}` : `${p.latitude.toFixed(2)}, ${p.longitude.toFixed(2)}`);
  const slow = r.places.filter((p) => (p.slow ?? 0) >= 0.2);
  // One hour alone can't be compared with a better one.
  const pins = r.places.filter((p) => p.slow !== null).slice(0, 80);
  const picked = r.places.find((p) => id(p) === at);
  const quickest = Math.max(1, ...r.hours.map((h) => h.kmh));
  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
        <Panel title={<span>Where traffic holds you up<span className="block text-xs font-normal text-muted">Usual speed in km/h of your own vehicles. Red roads are much slower than at their best hour</span></span>}>
          {pins.length ? (
            <>
              <div className="h-[24rem] overflow-hidden rounded-ctl"><MapView gentle pins={pins.map((p) => ({ id: id(p), lat: p.latitude, lng: p.longitude, label: `${name(p)}: ${Math.round(p.kmh)} km/h`, node: <RoadPin p={p} on={id(p) === at} />, z: Math.round((p.slow ?? 0) * 10), onClick: () => setAt(id(p)) }))} /></div>
              {picked && <p className="mt-3 text-sm text-fg" aria-live="polite">{name(picked)}: usually {Math.round(picked.kmh)} km/h, and {Math.round(picked.slowKmh)} km/h at {hourText(picked.slowHour)}. At its best {Math.round(picked.best)} km/h.</p>}
            </>
          ) : <EmptyState title="Not enough data yet">Atlas learns the roads from your vehicles&apos; positions. A road counts once vehicles passed it three times at the same hour.</EmptyState>}
        </Panel>
        <Panel title={<span>The slowest roads<span className="block text-xs font-normal text-muted">By the time they cost you in this period</span></span>}>
          {slow.length ? (
            <ol className="divide-y divide-line">
              {slow.slice(0, 8).map((p) => (
                <li key={id(p)}><button type="button" onClick={() => setAt(id(p))} className="flex w-full items-center justify-between gap-3 rounded-ctl py-2.5 text-left outline-none transition hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brand">
                  <span className="min-w-0"><span className="block truncate text-sm font-medium text-fg">{name(p)}</span><span className="block text-xs text-muted">Avoid {hourText(p.slowHour)}: {Math.round(p.slowKmh)} km/h then</span></span>
                  <span className="shrink-0 text-right text-sm font-medium tabular-nums text-fg">{span(Math.round(p.lost))}<span className="block text-xs font-normal text-muted">lost</span></span>
                </button></li>
              ))}
            </ol>
          ) : <EmptyState title={r.places.length ? 'No road stands out' : 'Not enough data yet'}>{r.places.length ? 'Your roads are about as fast at every hour.' : 'This fills up as your vehicles drive.'}</EmptyState>}
        </Panel>
      </div>
      <Panel title={<span>The best hour to drive<span className="block text-xs font-normal text-muted">Speed at every hour of the week</span></span>}>
        {r.hours.length ? <WeekHours data={r.hours.map((h) => ({ day: h.day, hour: h.hour, count: h.kmh }))} name="" strength={(n) => 1 - n / quickest} say={(n) => (n ? `${Math.round(n)} km/h` : 'nothing driven')} hint="Darker is slower. Point at an hour to see its speed." /> : <EmptyState title="Not enough data yet">This fills up as your vehicles drive.</EmptyState>}
      </Panel>
      <Panel pad={false} title="Areas you deliver to" action={<ExportButton list="analytics-trips" filters={{ ...filters, of: 'areas' }} count={r.areas.length} />}>
        <DataTable<Trip>
          rows={r.areas} rowKey={(x) => x.id}
          columns={[
            { key: 'name', header: 'Area', cell: (x) => x.name },
            { key: 'trips', header: 'Trips', align: 'right', cell: (x) => num(x.trips) },
            { key: 'on', header: 'On time', align: 'right', cell: (x) => { const y = rate(x); return y === null ? <Few /> : <span className={y < 0.8 ? 'text-warn' : ''}>{pct(y)}</span>; } },
            { key: 'minutes', header: 'A usual trip', align: 'right', cell: (x) => (x.minutes === null ? '—' : span(x.minutes)) },
            { key: 'best', header: 'Best to leave', align: 'right', cell: (x) => (x.bestHour === null || x.bestHour === x.worstHour ? <Few /> : <span className="text-ok">{hourText(x.bestHour)} <span className="text-xs text-muted">{span(x.bestMinutes!)}</span></span>) },
            { key: 'worst', header: 'Slowest to leave', align: 'right', cell: (x) => (x.worstHour === null || x.bestHour === x.worstHour ? '' : <>{hourText(x.worstHour)} <span className="text-xs text-muted">{span(x.worstMinutes!)}</span></>) },
          ]}
          empty={<EmptyState title="No finished trips in this period">Areas come from the delivery addresses.</EmptyState>}
        />
      </Panel>
    </div>
  );
}
