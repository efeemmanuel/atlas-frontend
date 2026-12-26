/**
 * Dashboard: one call for the cards, one for the period before (for "vs previous period"), one for the chart.
 * Cards are missing when the person can't see that area.
 */
'use client';
import { AlertTriangle, ArrowRight, PackageCheck, PackageX, Timer, Truck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ReactNode, useEffect, useState } from 'react';
import { AskBar } from '@/components/assistant/ask-bar';
import { askNext, useAssistantRights } from '@/components/assistant/types';
import { ChartPanel, OnTimeBars, RankBars } from '@/components/charts';
import { GetStarted, StartStep } from '@/components/dashboard-start';
import { Period, PeriodPicker, periodFor } from '@/components/period';
import { FollowingBar } from '@/components/shipments/following-page';
import { Badge, EmptyState, Notice, Panel, Skeleton, StatCard } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, change, day, num, previous, words } from '@/lib/format';
import { useSession } from '@/lib/session';

interface Dashboard {
  shipments: { onTheRoad: number; pending: number; failed: number; deliveredInPeriod: number; link: string };
  fleet: {
    drivers: { active: number; available: number }; vehicles: { active: number; available: number; onTrip: number; inMaintenance: number };
    serviceDue: { vehicle: string; dueAt: string | null }[]; documentsExpiring: { vehicle: string; document: string; expiresAt: string }[]; licencesExpiring: { driver: string; expiresAt: string }[];
  };
  onTime: { rate: number | null; late: number; perDriver: { name: string; delivered: number; late: number; rate: number | null }[]; link: string };
  alerts: { open: number; byRule: Record<string, number> };
  activity: { at: string; actor: string | null; did: string }[];
  start: StartStep[] | null;
}
interface Trend { interval: string; rows: { date: string; delivered: number; onTime: number; late: number }[] }

export default function DashboardPage() {
  const s = useSession();
  const router = useRouter();
  const rights = useAssistantRights();
  const [period, setPeriod] = useState<Period>(() => periodFor('30'));
  const [d, setD] = useState<Dashboard>();
  const [prev, setPrev] = useState<Dashboard>();
  const [trend, setTrend] = useState<Trend>();
  const [error, setError] = useState('');

  useEffect(() => {
    const q = (from: string, to: string, extra = {}) => new URLSearchParams({ ...(s.branchId && { branchId: s.branchId }), from, to, ...extra });
    const p = previous(period.from, period.to);
    const days = (new Date(period.to).getTime() - new Date(period.from).getTime()) / 86_400_000;
    Promise.all([api<Dashboard>(`/dashboard?${q(period.from, period.to)}`), api<Dashboard>(`/dashboard?${q(p.from, p.to)}`), api<Trend>(`/dashboard/trends?${q(period.from, period.to, { interval: days > 45 ? 'week' : 'day' })}`)])
      .then(([now, before, t]) => {
        setD(now);
        setPrev(before);
        setTrend(t);
        setError('');
      })
      .catch((e) => setError(e.message));
  }, [s, period]);

  const hour = new Date().getHours();
  const hello = `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${s.user.fullName.split(' ')[0]}`;
  const branchName = s.branches.find((b) => b.id === s.branchId)?.name ?? (s.branches.length > 1 ? 'All my branches' : s.branding.name);
  const due = d ? [
    ...d.fleet.licencesExpiring.map((x) => ({ t: `${x.driver}: licence`, at: x.expiresAt })),
    ...d.fleet.documentsExpiring.map((x) => ({ t: `${x.vehicle}: ${x.document}`, at: x.expiresAt })),
    ...d.fleet.serviceDue.map((x) => ({ t: `${x.vehicle}: service`, at: x.dueAt })),
  ] : [];

  return (
    <div className="space-y-5">
      <section className="panel flex flex-wrap items-end justify-between gap-4 p-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-brand">{branchName}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-fg sm:text-3xl">{hello}</h1>
          <p className="mt-2 text-sm text-muted">{d ? `${num(d.shipments.onTheRoad)} on the road, ${num(d.shipments.pending)} waiting to go` : 'Here is how things stand'}.</p>
        </div>
        <PeriodPicker value={period} onChange={setPeriod} />
      </section>
      {rights.ask && <div className="panel p-3"><AskBar placeholder="Ask Atlas: who still has cash?" onAsk={(q) => { askNext(q); router.push('/ask'); }} /></div>}
      {!!d?.alerts.open && <AlertsBanner alerts={d.alerts} />}
      <FollowingBar />
      {error && <Notice>{error}</Notice>}
      <GetStarted steps={d?.start} />
      {!d && !error && <Loading />}
      {d && trend && (
        <>
          <div className="stats grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="On the road" value={num(d.shipments.onTheRoad)} icon={<Truck />} hint="Right now" href="/today?show=on_road" />
            <StatCard label="Delivered" value={num(d.shipments.deliveredInPeriod)} icon={<PackageCheck />} change={change(d.shipments.deliveredInPeriod, prev?.shipments.deliveredInPeriod)} hint="vs previous period" href={d.shipments.link} />
            <StatCard label="On time" about="Deliveries made within the promised time, out of those that had one. Deliveries without a promised time are left out." value={d.onTime.rate == null ? '—' : `${d.onTime.rate}%`} icon={<Timer />} change={change(d.onTime.rate, prev?.onTime.rate)} hint={`${d.onTime.late} late`} tone={d.onTime.rate != null && d.onTime.rate < 80 ? 'warn' : undefined} href={d.onTime.link} />
            <StatCard label="Failed" about="Deliveries that couldn't be made and are still with the rider: try again or return them." value={num(d.shipments.failed)} icon={<PackageX />} hint="Try again or return" tone={d.shipments.failed ? 'bad' : undefined} href="/shipments?status=delivery_failed" />
          </div>
          <div className="grid gap-4 [&>*]:min-w-0 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <ChartPanel title="Deliveries" subtitle={`per ${trend.interval}, on time and late`} table={{ headers: ['Date', 'Delivered', 'On time', 'Late'], rows: trend.rows.map((r) => [r.date, r.delivered, r.onTime, r.late]) }}>
              {trend.rows.some((r) => r.onTime || r.late) ? <OnTimeBars data={trend.rows} /> : <p className="py-8 text-center text-sm text-muted">{trend.rows.some((r) => r.delivered) ? 'Nothing delivered had a promised time, so nothing counts as on time or late.' : 'No deliveries in this period.'}</p>}
            </ChartPanel>
            <Panel title="On time by rider">
              <RankBars max={100} format={(n) => `${n}%`} rows={d.onTime.perDriver.slice(0, 5).map((r) => ({ name: r.name, value: r.rate ?? 0, note: `${r.delivered} delivered, ${r.late} late` }))} />
            </Panel>
          </div>
          <div className="grid items-start gap-4 [&>*]:min-w-0 lg:grid-cols-2">
            <Panel title="Riders and vehicles">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Mini label="Riders free" value={`${d.fleet.drivers.available}/${d.fleet.drivers.active}`} />
                <Mini label="Vehicles free" value={`${d.fleet.vehicles.available}/${d.fleet.vehicles.active}`} />
                <Mini label="On a trip" value={d.fleet.vehicles.onTrip} />
                <Mini label="In the workshop" value={d.fleet.vehicles.inMaintenance} />
              </div>
              {due.length > 0 && (
                <div className="mt-4 space-y-1.5 border-t border-line pt-3">
                  <p className="text-xs font-medium text-muted">Due soon</p>
                  {due.slice(0, 3).map((i) => {
                    const late = !!i.at && new Date(i.at) < new Date();
                    return <p key={i.t} className="flex items-center justify-between gap-2 text-sm"><span className="truncate text-fg">{i.t}</span>{i.at && <Badge tone={late ? 'bad' : 'warn'}>{late ? 'overdue' : day(i.at)}</Badge>}</p>;
                  })}
                </div>
              )}
            </Panel>
            <Panel title="Recent activity">
              {d.activity.length ? (
                <ol className="relative space-y-4 before:absolute before:bottom-1 before:left-[7px] before:top-1 before:w-px before:bg-line">
                  {d.activity.slice(0, 7).map((a, i) => (
                    <li key={i} className="relative flex gap-3 pl-6 text-sm">
                      <span className="absolute left-0 top-1 h-[15px] w-[15px] rounded-full border-[3px] border-[color-mix(in_srgb,var(--surface)_100%,var(--bg))] bg-brand" />
                      <span className="flex-1"><span className="font-medium text-fg">{a.actor ?? 'System'}</span> <span className="text-muted">{a.did}</span></span>
                      <span className="shrink-0 text-xs text-muted">{ago(a.at)}</span>
                    </li>
                  ))}
                </ol>
              ) : <EmptyState title="Nothing yet">Actions your team takes will show here.</EmptyState>}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}

function Mini({ label, value }: { label: string; value: ReactNode }) {
  return <div><p className="text-xl font-semibold tabular-nums text-fg">{value}</p><p className="text-xs text-muted">{label}</p></div>;
}

function AlertsBanner({ alerts }: { alerts: Dashboard['alerts'] }) {
  return (
    <Link href="/notifications" className="panel flex items-center gap-3 px-4 py-3 text-sm outline-none transition hover:brightness-105 focus-visible:ring-2 focus-visible:ring-brand">
      <AlertTriangle aria-hidden className="h-4 w-4 shrink-0 text-warn" />
      <span className="min-w-0 flex-1 text-fg"><span className="font-medium">{alerts.open} to look at</span> <span className="text-muted">{Object.entries(alerts.byRule).map(([k, n]) => `${words(k)} (${n})`).join(', ')}</span></span>
      <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-muted" />
    </Link>
  );
}

function Loading() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full" />)}</div>
      <Skeleton className="h-72 w-full" />
    </div>
  );
}
