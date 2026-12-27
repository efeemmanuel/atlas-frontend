/**
 * Dashboard: first what needs somebody, then today, then how it is going over a period (against the one before).
 */
'use client';
import { ChevronRight, CircleCheck, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ReactNode, useEffect, useState } from 'react';
import { AskBar } from '@/components/assistant/ask-bar';
import { useChat } from '@/components/assistant/chat';
import { Spark } from '@/components/assistant/spark';
import { examplesFor, useAssistantRights } from '@/components/assistant/types';
import { ChartPanel, OnTimeBars, RankBars } from '@/components/charts';
import { GetStarted, StartStep } from '@/components/dashboard-start';
import { RULES } from '@/components/notifications/types';
import { Period, PeriodPicker, periodFor } from '@/components/period';
import { useCanCreateDeliveries } from '@/components/shipments/delivery-form';
import { FollowingBar } from '@/components/shipments/following-page';
import { About, Button, EmptyState, Notice, Panel, Skeleton, StatCard } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, change, day, exactMoney, num, previous, todayIn, words } from '@/lib/format';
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
  /** This minute. `missing` is null for whoever may not see cash. */
  needs: { late: number; sos: number; road: number; missing: number | null };
}
interface Trend { interval: string; rows: { date: string; delivered: number; onTime: number; late: number }[] }

export default function DashboardPage() {
  const s = useSession();
  const router = useRouter();
  const rights = useAssistantRights(), chat = useChat();
  const [period, setPeriod] = useState<Period>(() => periodFor('30'));
  const [d, setD] = useState<Dashboard>();
  const canCreate = useCanCreateDeliveries();
  const [today, setToday] = useState<Dashboard>();
  const [prev, setPrev] = useState<Dashboard>();
  const [trend, setTrend] = useState<Trend>();
  const [error, setError] = useState('');

  useEffect(() => {
    const q = (from: string, to: string, extra = {}) => new URLSearchParams({ ...(s.branchId && { branchId: s.branchId }), from, to, ...extra });
    const now = todayIn(s.branding.timezone);
    const p = previous(period.from, period.to);
    const days = (new Date(period.to).getTime() - new Date(period.from).getTime()) / 86_400_000;
    // One answer for the whole page: this period, the one before, today and the trend.
    api<Dashboard & { page: { before: Dashboard; today: Dashboard; trend: Trend } }>(`/dashboard?${q(period.from, period.to, { beforeFrom: p.from, beforeTo: p.to, today: now, trend: days > 45 ? 'week' : 'day' })}`)
      .then(({ page, ...mine }) => {
        setD(mine as Dashboard);
        setToday(page.today);
        setPrev(page.before);
        setTrend(page.trend);
        setError('');
      })
      .catch((e) => setError(e.message));
  }, [s, period]);

  const hour = new Date().getHours();
  const hello = `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${s.user.fullName.split(' ')[0]}`;
  const branchName = s.branches.find((b) => b.id === s.branchId)?.name ?? (s.branches.length > 1 ? 'All my branches' : s.branding.name);

  const needs = d ? needsOf(d, s) : [];

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-fg sm:text-[32px]">{hello}</h1>
          <p className="mt-1 text-sm text-muted">{s.branches.length > 1 ? `${branchName}, ` : ''}{day(todayIn(s.branding.timezone))}</p>
        </div>
        {canCreate && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/today/new')}>New delivery</Button>}
      </header>
      {error && <Notice>{error}</Notice>}
      <FollowingBar />
      <GetStarted steps={d?.start} />
      {!d && !error && <Loading />}
      {d && trend && (
        <>
          <Part title="Needs you now">
            {needs.length ? (
              <ul className="panel divide-y divide-line overflow-hidden">
                {needs.map((n) => (
                  <li key={n.title}>
                    <Link href={n.href} className="flex items-center gap-3 px-5 py-3.5 outline-none transition hover:bg-surface-2 focus-visible:bg-surface-2">
                      <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${n.tone === 'bad' ? 'bg-bad' : 'bg-warn'}`} />
                      <span className="min-w-0 flex-1 text-sm"><span className="font-medium text-fg">{n.title}</span> <span className="text-muted max-sm:block sm:ml-1.5">{n.what}</span></span>
                      <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="panel flex items-center gap-3 px-5 py-4 text-sm text-muted"><CircleCheck aria-hidden className="h-5 w-5 text-ok" />Nothing needs you right now.</p>}
          </Part>

          <Part title="Today">
            <div className="stats grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard label="On the road" value={num(d.shipments.onTheRoad)} hint="Right now" href="/today?show=on_road" />
              <StatCard label="Waiting to go" value={num(d.shipments.pending)} hint="Not left yet" href="/today?show=waiting" />
              <StatCard label="Delivered" value={today ? num(today.shipments.deliveredInPeriod) : '—'} hint="Since this morning" href="/today?show=delivered" />
              <StatCard label="Riders free" value={num(d.fleet.drivers.available)} hint={`Of ${num(d.fleet.drivers.active)}`} href="/drivers" />
            </div>
          </Part>
          {rights.ask && (
            <section aria-label="Ask Atlas" className="panel ai-glow p-5">
              <div className="flex items-center gap-3">
                <Spark />
                <div className="min-w-0"><h2 className="text-base font-semibold text-fg">Ask Atlas</h2><p className="text-sm text-muted">Ask in your own words. The figures come from your records.</p></div>
              </div>
              <div className="mt-4"><AskBar placeholder="Who still has cash?" onAsk={(q) => { chat.ask({ question: q }, q); router.push('/ask'); }} /></div>
              <div className="mt-3 flex flex-wrap gap-2">
                {examplesFor(s.can).map((e) => <Button key={e.key} size="sm" variant="secondary" onClick={() => { chat.ask({ ready: e.key }, e.text); router.push('/ask'); }}>{e.text}</Button>)}
              </div>
            </section>
          )}

          <Part title="How it is going" action={<PeriodPicker value={period} onChange={setPeriod} />}>
            <div className="grid gap-3 [&>*]:min-w-0 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <ChartPanel
                title="Deliveries"
                subtitle={`per ${trend.interval}, on time and late`}
                table={{ headers: ['Date', 'Delivered', 'On time', 'Late'], rows: trend.rows.map((r) => [r.date, r.delivered, r.onTime, r.late]) }}
              >
                <div className="mb-5 flex flex-wrap gap-x-10 gap-y-3">
                  <Figure label="Delivered" value={num(d.shipments.deliveredInPeriod)} change={change(d.shipments.deliveredInPeriod, prev?.shipments.deliveredInPeriod)} href={d.shipments.link} />
                  <Figure label="On time" about="Deliveries made within the promised time, out of those that had one. Deliveries without a promised time are left out." value={d.onTime.rate == null ? '—' : `${d.onTime.rate}%`} change={change(d.onTime.rate, prev?.onTime.rate)} href={d.onTime.link} />
                  <Figure label="Late" value={num(d.onTime.late)} />
                </div>
                {trend.rows.some((r) => r.onTime || r.late) ? <OnTimeBars data={trend.rows} /> : <p className="py-8 text-center text-sm text-muted">{trend.rows.some((r) => r.delivered) ? 'Nothing delivered had a promised time, so nothing counts as on time or late.' : 'No deliveries in this period.'}</p>}
              </ChartPanel>
              <Panel title="On time by rider">
                <RankBars max={100} format={(n) => `${n}%`} rows={d.onTime.perDriver.slice(0, 5).map((r) => ({ name: r.name, value: r.rate ?? 0, note: `${r.delivered} delivered, ${r.late} late` }))} />
              </Panel>
            </div>
          </Part>

          <Part title="Recent activity">
            <Panel pad={false}>
              {d.activity.length ? (
                <ul className="divide-y divide-line">
                  {d.activity.slice(0, 6).map((a, i) => (
                    <li key={i} className="flex items-baseline justify-between gap-4 px-5 py-3 text-sm">
                      <span className="min-w-0"><span className="font-medium text-fg">{a.actor ?? 'System'}</span> <span className="text-muted">{a.did}</span></span>
                      <span className="shrink-0 text-xs text-muted">{ago(a.at)}</span>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState title="Nothing yet">Actions your team takes will show here.</EmptyState>}
            </Panel>
          </Part>
        </>
      )}
    </div>
  );
}

interface Need { title: string; what: string; href: string; tone: 'bad' | 'warn' }
/** What waits for somebody, the most serious first. The figures are the API's. */
function needsOf(d: Dashboard, s: ReturnType<typeof useSession>): Need[] {
  const deliveries = s.can('shipments.view'), n = d.needs, map = s.can('fleet.view') ? '/command-center' : '/today';
  // Late has its own line, counted now; the notification about it is only made once an hour.
  const told = Object.entries(d.alerts.byRule).filter(([k]) => k !== 'shipment_late' || !deliveries), open = told.reduce((sum, [, x]) => sum + x, 0);
  const f = d.shipments.failed, late = (at: string | null) => !!at && new Date(at) < new Date();
  const due = [
    ...d.fleet.licencesExpiring.map((x) => ({ who: x.driver, what: 'licence', at: x.expiresAt as string | null, href: '/drivers' })),
    ...d.fleet.documentsExpiring.map((x) => ({ who: x.vehicle, what: x.document, at: x.expiresAt as string | null, href: '/vehicles' })),
    ...d.fleet.serviceDue.map((x) => ({ who: x.vehicle, what: 'service', at: x.dueAt, href: '/vehicles' })),
  ].sort((a, b) => Number(late(b.at)) - Number(late(a.at)));
  return [
    ...(n.sos && deliveries ? [{ title: n.sos === 1 ? 'A rider asked for help' : `${num(n.sos)} riders asked for help`, what: 'SOS. Call them now, then mark it as handled.', href: map, tone: 'bad' as const }] : []),
    ...(n.missing ? [{ title: `${exactMoney(n.missing, s.branding.currency)} is missing`, what: 'Less was given in than was collected.', href: s.branding.switches.closeDay ? '/today/close' : '/today/cash', tone: 'bad' as const }] : []),
    ...(f && deliveries ? [{ title: `${num(f)} not delivered`, what: 'The goods are still with the rider. Try again or return them.', href: '/shipments?status=delivery_failed', tone: 'bad' as const }] : []),
    ...(n.late && deliveries ? [{ title: n.late === 1 ? '1 delivery is late' : `${num(n.late)} deliveries are late`, what: 'Past the promised time.', href: '/today?show=late', tone: 'warn' as const }] : []),
    ...(n.road && deliveries ? [{ title: `${num(n.road)} to look at on the road`, what: 'A stop, a detour, a code that was missing or something a rider reported.', href: map, tone: 'warn' as const }] : []),
    ...(open ? [{ title: `${num(open)} ${open === 1 ? 'notification' : 'notifications'}`, what: told.map(([k, x]) => `${RULES[k as keyof typeof RULES] ?? words(k)} (${x})`).join(', '), href: '/notifications', tone: 'warn' as const }] : []),
    ...due.slice(0, 3).map((x) => ({ title: `${x.who}: ${x.what}`, what: x.at ? (late(x.at) ? `was due ${day(x.at)}` : `due ${day(x.at)}`) : 'due soon', href: x.href, tone: late(x.at) ? ('bad' as const) : ('warn' as const) })),
  ];
}

/** A part of the page under its own heading. */
function Part({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold tracking-tight text-fg">{title}</h2>{action}</div>
      {children}
    </section>
  );
}

function Figure({ label, about, value, change: by, href }: { label: string; about?: string; value: ReactNode; change?: number | null; href?: string }) {
  const text = <span className="text-2xl font-semibold tracking-tight tabular-nums text-fg">{value}</span>;
  return (
    <div>
      <p className="text-[13px] text-muted">{label}{about && <>{' '}<About text={about} /></>}</p>
      <p className="mt-0.5 flex items-baseline gap-2">
        {href ? <Link href={href} className="rounded outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand">{text}</Link> : text}
        {by != null && by !== 0 && <span title="Compared with the period before" className={`text-xs font-medium tabular-nums ${by > 0 ? 'text-ok' : 'text-bad'}`}>{by > 0 ? '+' : ''}{by}%</span>}
      </p>
    </div>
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
