/**
 * Dashboard (F30). One call for the cards, one for the period before (for "vs previous period"),
 * one for the trend charts. Cards are missing when the user can't see that area.
 * The top changes with the business's theme:
 *   command          a full 3D yard stage with panels floating over it
 *   glass, midnight  a banner with the 3D yard
 *   clean            a plain header
 * With 3D switched off, the scene is left out.
 */
'use client';
import { AlertTriangle, ArrowRight, Boxes, CircleDollarSign, ClipboardCheck, PackageCheck, ShoppingCart, Timer, Truck } from 'lucide-react';
import Link from 'next/link';
import { ReactNode, useEffect, useState } from 'react';
import { ChartPanel, OnTimeBars, RankBars, TrendArea } from '@/components/charts';
import { Period, PeriodPicker, periodFor } from '@/components/period';
import { Model, useBrand, YardScene } from '@/components/three/lazy';
import { Badge, EmptyState, Notice, Panel, Skeleton, StatCard } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, change, money, num, previous, words } from '@/lib/format';
import { useSession } from '@/lib/session';
import { CalendarPanel } from '@/components/tasks/calendar-panel';
import { TasksPanel } from '@/components/tasks/tasks-panel';

export default function DashboardPage() {
  const s = useSession();
  const brand = useBrand();
  const [period, setPeriod] = useState<Period>(() => periodFor('30'));
  const [d, setD] = useState<any>(null);
  const [prev, setPrev] = useState<any>(null);
  const [trend, setTrend] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const q = (from: string, to: string, extra = {}) => new URLSearchParams({ ...(s.branchId && { branchId: s.branchId }), from, to, ...extra });
    const p = previous(period.from, period.to);
    const days = (new Date(period.to).getTime() - new Date(period.from).getTime()) / 86_400_000;
    Promise.all([
      api(`/dashboard?${q(period.from, period.to)}`),
      api(`/dashboard?${q(p.from, p.to)}`),
      s.can('analytics.view') && api(`/analytics/trends?${q(period.from, period.to, { interval: days > 45 ? 'week' : 'day' })}`),
    ])
      .then(([now, before, t]) => {
        setD(now);
        setPrev(before);
        setTrend(t);
        setError('');
      })
      .catch((e) => setError(e.message));
  }, [s, period]);

  const cur = s.branding.currency;
  const theme = s.branding.theme;
  const scene = s.branding.show3d;
  const hour = new Date().getHours();
  const hello = `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${s.user.fullName.split(' ')[0]}`;
  const branchName = s.branches.find((b) => b.id === s.branchId)?.name ?? (s.moduleOn('branches') ? 'All my branches' : s.branding.name);

  return (
    // Two columns on wide screens: the dashboard scrolls on the left, Tasks stays put on the right.
    <div className="space-y-5">
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
    <div className="min-w-0 space-y-5">
      {/* The greeting and any alerts stay pinned; the cards and charts scroll under them. */}
      <div className="page-bg sticky top-[76px] z-10 -mt-3 space-y-3 pb-1 pt-3">
      {/* ------------------------------------------------ top, by theme */}
      {theme === 'command' && scene ? (
        <section className="panel relative h-[460px] overflow-hidden !p-0">
          {scene && <div className="absolute inset-0"><YardScene brand={brand} motion={s.motion} zoom={70} /></div>}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[color-mix(in_srgb,var(--bg)_70%,transparent)]" />
          <div className="absolute left-5 top-5 max-w-[calc(100%-40px)]">
            <h1 className="text-2xl font-semibold tracking-tight text-fg">{hello}</h1>
            <p className="text-sm text-muted">{branchName}</p>
          </div>
          <div className="absolute right-5 top-5 hidden sm:block"><PeriodPicker value={period} onChange={setPeriod} /></div>
          {d && (
            <>
              <FloatPanel className="bottom-5 left-5 hidden w-80 md:block" title="Command overview">
                {[
                  d.orders && { label: 'Orders', sub: 'in period', value: num(d.orders.total), icon: <ShoppingCart /> },
                  d.shipments && { label: 'On the road', sub: 'right now', value: num(d.shipments.onTheRoad), icon: <Truck /> },
                  d.stock && { label: 'Warehouses', sub: 'holding stock', value: num(d.stock.byLocation.filter((l: any) => l.onHand > 0).length), icon: <Boxes /> },
                ].filter(Boolean).map((r: any) => (
                  <div key={r.label} className="flex items-center gap-3 rounded-ctl bg-surface-2 px-3 py-2.5">
                    <span className="text-muted [&>svg]:h-4 [&>svg]:w-4">{r.icon}</span>
                    <span className="flex-1 leading-tight"><span className="block text-sm font-medium text-fg">{r.label}</span><span className="text-xs text-muted">{r.sub}</span></span>
                    <span className="text-lg font-semibold tabular-nums text-fg">{r.value}</span>
                  </div>
                ))}
              </FloatPanel>
              {d.onTime && (
                <FloatPanel className="left-1/2 top-24 hidden w-72 -translate-x-1/2 lg:block" title="On-time delivery">
                  <div className="flex items-center gap-3">
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-brand" style={{ width: `${d.onTime.rate ?? 0}%` }} /></div>
                    <span className="text-xl font-semibold tabular-nums text-fg">{d.onTime.rate == null ? '—' : `${d.onTime.rate}%`}</span>
                  </div>
                </FloatPanel>
              )}
              {d.alerts && (
                <FloatPanel className="bottom-5 right-5 hidden w-72 md:block" title="Notifications" action={<Badge tone={d.alerts.open ? 'bad' : 'ok'}>{d.alerts.open} open</Badge>}>
                  {Object.entries(d.alerts.byRule).slice(0, 3).map(([k, v]) => (
                    <Link key={k} href="/notifications" className="flex items-center gap-3 rounded-ctl bg-surface-2 px-3 py-2 text-sm hover:brightness-105">
                      <AlertTriangle className="h-4 w-4 text-warn" /><span className="flex-1 text-fg">{words(k)}</span><span className="font-medium tabular-nums text-fg">{v as number}</span>
                    </Link>
                  ))}
                  {!Object.keys(d.alerts.byRule).length && <p className="text-sm text-muted">All clear.</p>}
                </FloatPanel>
              )}
            </>
          )}
        </section>
      ) : theme === 'clean' ? (
        <div className="flex flex-wrap items-end justify-between gap-4 pt-2">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg">{hello}</h1>
            <p className="mt-1 text-sm text-muted">{branchName} · {period.from} to {period.to}</p>
          </div>
          <PeriodPicker value={period} onChange={setPeriod} />
        </div>
      ) : (
        <section className="panel relative overflow-hidden !p-0" style={{ background: 'linear-gradient(var(--surface), var(--surface)), var(--bg)' }}>
          <div className="absolute inset-0 bg-[radial-gradient(600px_300px_at_100%_0%,var(--brand-soft),transparent_70%)]" />
          <div className={`relative grid items-center ${scene ? 'md:grid-cols-[1fr_minmax(320px,46%)]' : ''}`}>
            <div className="p-6">
              <p className="text-xs font-medium uppercase tracking-wider text-brand">{branchName}</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight text-fg">{hello}</h1>
              <p className="mt-2 max-w-md text-sm text-muted">
                {d?.shipments ? `${d.shipments.onTheRoad} on the road, ${d.shipments.pending} waiting to go` : 'Here is how things stand'}
                {d?.alerts?.open ? ` and ${d.alerts.open} notification${d.alerts.open > 1 ? 's' : ''} to look at.` : '.'}
              </p>
              <div className="mt-5"><PeriodPicker value={period} onChange={setPeriod} /></div>
            </div>
            {scene && <div className="hidden h-56 md:block"><YardScene brand={brand} motion={s.motion} zoom={44} /></div>}
          </div>
        </section>
      )}
      {d?.alerts?.open > 0 && <AlertsBanner alerts={d.alerts} />}
      </div>
      {theme === 'command' && scene && <div className="sm:hidden"><PeriodPicker value={period} onChange={setPeriod} /></div>}

      {error && <Notice>{error}</Notice>}
      {!d && !error && <Loading />}

      {d && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {d.orders && <StatCard label="Orders" value={num(d.orders.total)} icon={<ShoppingCart />} change={change(d.orders.total, prev?.orders?.total)} hint="vs previous period" href={d.orders.link} />}
            {d.shipments && <StatCard label="Delivered" value={num(d.shipments.deliveredInPeriod)} icon={<PackageCheck />} change={change(d.shipments.deliveredInPeriod, prev?.shipments?.deliveredInPeriod)} hint="vs previous period" href={d.shipments.link} />}
            {d.onTime && <StatCard label="On-time delivery" value={d.onTime.rate == null ? '—' : `${d.onTime.rate}%`} icon={<Timer />} change={change(d.onTime.rate, prev?.onTime?.rate)} hint={`${d.onTime.late} late`} tone={d.onTime.rate != null && d.onTime.rate < 80 ? 'warn' : undefined} href="/analytics" />}
            {d.costs && <StatCard label="Cost per delivery" value={d.costs.averagePerDelivery == null ? '—' : money(d.costs.averagePerDelivery, cur)} icon={<CircleDollarSign />} change={change(d.costs.averagePerDelivery, prev?.costs?.averagePerDelivery)} goodWhen="down" hint={`${money(d.costs.total, cur)} total`} href="/analytics" />}
          </div>

          {trend && (
            <div className="grid gap-4 xl:grid-cols-2">
              {d.shipments && (
                <ChartPanel title="Deliveries" subtitle={`per ${trend.interval}, on time and late`} table={{ headers: ['Date', 'On time', 'Late'], rows: trend.rows.map((r: any) => [r.date, r.onTime, r.late]) }}>
                  <OnTimeBars data={trend.rows} />
                </ChartPanel>
              )}
              {d.orders && (
                <ChartPanel title="Order value" subtitle={`per ${trend.interval}, cancelled left out`} table={{ headers: ['Date', 'Orders', 'Value'], rows: trend.rows.map((r: any) => [r.date, r.orders, money(r.orderValue, cur)]) }}>
                  <TrendArea data={trend.rows} dataKey="orderValue" name="Order value" format={(n) => money(n, cur)} />
                </ChartPanel>
              )}
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-3">
            {d.onTime && (
              <Panel title="On time by driver" action={s.can('analytics.view') && <Link href="/analytics" className="text-xs font-medium text-brand hover:underline">Analytics</Link>}>
                <RankBars max={100} format={(n) => `${n}%`} rows={d.onTime.perDriver.slice(0, 5).map((r: any) => ({ name: r.name, value: r.rate ?? 0, note: `${r.delivered} delivered, ${r.late} late` }))} />
              </Panel>
            )}
            {d.fleet && (
              <Panel title="Fleet">
                <div className="flex items-center gap-4">
                  <Model kind="truck" show3d={scene} motion={s.motion} size={92} />
                  <div className="grid flex-1 grid-cols-2 gap-3">
                    <Mini label="Drivers free" value={`${d.fleet.drivers.available}/${d.fleet.drivers.active}`} />
                    <Mini label="Vehicles free" value={`${d.fleet.vehicles.available}/${d.fleet.vehicles.active}`} />
                    <Mini label="On a trip" value={d.fleet.vehicles.onTrip} />
                    <Mini label="In the workshop" value={d.fleet.vehicles.inMaintenance} />
                  </div>
                </div>
                <Due items={[
                  ...d.fleet.licencesExpiring.map((x: any) => ({ t: `${x.driver}: licence`, at: x.expiresAt })),
                  ...d.fleet.documentsExpiring.map((x: any) => ({ t: `${x.vehicle}: ${x.document}`, at: x.expiresAt })),
                  ...d.fleet.serviceDue.map((x: any) => ({ t: `${x.vehicle}: service`, at: x.dueAt })),
                ]} />
              </Panel>
            )}
            <div className="space-y-4">
              {(d.handovers || d.transfers) && (
                <div className="grid grid-cols-2 gap-4">
                  {d.handovers && <Panel href={d.handovers.link}><Mini icon={<ClipboardCheck />} label="Handovers waiting" value={d.handovers.waiting} tone={d.handovers.inRecount ? 'bad' : d.handovers.waiting ? 'warn' : undefined} /></Panel>}
                  {d.transfers && <Panel href={d.transfers.link}><Mini icon={<Truck />} label="Transfers to receive" value={d.transfers.waitingToReceive} tone={d.transfers.waitingToReceive ? 'warn' : undefined} /></Panel>}
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {d.stock && (
              <ChartPanel title="Stock by warehouse" subtitle="units on hand" table={{ headers: ['Warehouse', 'Products', 'On hand', 'Reserved'], rows: d.stock.byLocation.map((l: any) => [l.location, l.products, l.onHand, l.reserved]) }}>
                <div className="flex items-start gap-4">
                  <Model kind="warehouse" show3d={scene} motion={s.motion} size={88} />
                  <div className="flex-1"><RankBars format={num} rows={d.stock.byLocation.map((l: any) => ({ name: l.location, value: l.onHand, note: `${l.products} products${l.reserved ? `, ${l.reserved} reserved` : ''}` }))} /></div>
                </div>
              </ChartPanel>
            )}
            <Panel title="Recent activity">
              {d.activity.length ? (
                <ol className="relative space-y-4 before:absolute before:bottom-1 before:left-[7px] before:top-1 before:w-px before:bg-line">
                  {d.activity.slice(0, 7).map((a: any, i: number) => (
                    <li key={i} className="relative flex gap-3 pl-6 text-sm">
                      <span className="absolute left-0 top-1 h-[15px] w-[15px] rounded-full border-[3px] border-[color-mix(in_srgb,var(--surface)_100%,var(--bg))] bg-brand" />
                      <span className="flex-1"><span className="font-medium text-fg">{a.actor ?? 'System'}</span> <span className="text-muted">{words(a.action).toLowerCase()}</span></span>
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
    <aside aria-label="Tasks" className="min-w-0 xl:sticky xl:top-[88px] xl:max-h-[calc(100vh-100px)] xl:overflow-y-auto xl:rounded-panel no-scrollbar">
      <div className="space-y-5">
        <TasksPanel compact />
        <CalendarPanel />
      </div>
    </aside>
    </div>
    </div>
  );
}

function FloatPanel({ className, title, action, children }: { className: string; title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className={`panel rise absolute space-y-2 p-4 ${className}`}>
      <div className="mb-1 flex items-center justify-between"><p className="text-sm font-semibold text-fg">{title}</p>{action}</div>
      {children}
    </div>
  );
}

function Mini({ label, value, tone, icon }: { label: string; value: ReactNode; tone?: 'bad' | 'warn'; icon?: ReactNode }) {
  return (
    <div>
      {icon && <span className="mb-2 flex h-8 w-8 items-center justify-center rounded-ctl bg-brand-soft text-brand [&>svg]:h-4 [&>svg]:w-4">{icon}</span>}
      <p className={`text-xl font-semibold tabular-nums ${tone === 'bad' ? 'text-bad' : tone === 'warn' ? 'text-warn' : 'text-fg'}`}>{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}

function Due({ items }: { items: { t: string; at?: string }[] }) {
  if (!items.length) return null;
  return (
    <div className="mt-4 space-y-1.5 border-t border-line pt-3">
      <p className="text-xs font-medium text-muted">Due soon</p>
      {items.slice(0, 3).map((i) => {
        const late = i.at && new Date(i.at) < new Date();
        return (
          <p key={i.t} className="flex items-center justify-between gap-2 text-sm">
            <span className="truncate text-fg">{i.t}</span>
            {i.at && <Badge tone={late ? 'bad' : 'warn'}>{late ? 'overdue' : new Date(i.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</Badge>}
          </p>
        );
      })}
      <Link href="/vehicles" className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-brand hover:underline">Fleet <ArrowRight className="h-3 w-3" /></Link>
    </div>
  );
}

function Loading() {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="panel space-y-3 p-5"><Skeleton className="h-3 w-24" /><Skeleton className="h-8 w-20" /><Skeleton className="h-3 w-32" /></div>)}</div>
      <div className="grid gap-4 xl:grid-cols-2">{Array.from({ length: 2 }).map((_, i) => <div key={i} className="panel p-5"><Skeleton className="h-56 w-full" /></div>)}</div>
    </div>
  );
}

/** Open alerts, as a banner across the top of the dashboard. Hidden when all is clear. */
function AlertsBanner({ alerts }: { alerts: { open: number; link: string; byRule: Record<string, number> } }) {
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-panel border border-bad/30 px-4 py-3" style={{ background: 'linear-gradient(color-mix(in srgb, var(--bad) 10%, var(--surface)), color-mix(in srgb, var(--bad) 10%, var(--surface)))' }}>
      <span className="flex items-center gap-2 text-sm font-semibold text-fg">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-bad/15 text-bad"><AlertTriangle className="h-4 w-4" /></span>
        {alerts.open} thing{alerts.open > 1 ? 's' : ''} need{alerts.open > 1 ? '' : 's'} attention
      </span>
      <span className="flex flex-wrap gap-2">
        {Object.entries(alerts.byRule).map(([k, v]) => (
          <Link key={k} href={`/notifications?rule=${k}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-medium text-fg hover:bg-surface-2">
            {words(k)} <span className="tabular-nums text-bad">{v}</span>
          </Link>
        ))}
      </span>
      <Link href={alerts.link} className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">View all <ArrowRight className="h-4 w-4" /></Link>
    </div>
  );
}
