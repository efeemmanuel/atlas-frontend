/** One business at a glance: its health, figures against the period before, charts, branches, people and features; beside them its details. */
'use client';
import { Banknote, CheckCircle2, CircleAlert, CircleX, ClipboardList, MapPin, PackageCheck, Timer, Truck, Users, Wallet } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { AccountDetail, owingText } from '@/components/billing/types';
import { ChartPanel, OnTimeBars, RankBars, TrendArea } from '@/components/charts';
import { Avatar, Badge, DataTable, EmptyState, Fact, Panel, Segmented, Skeleton, StatCard, TextLink } from '@/components/ui';
import { ago, change, day, exactMoney, money, num, words } from '@/lib/format';
import { usePlatform } from './session';
import { PackDots } from './tenant-bits';
import { Figures, Insights, priceOf, TenantDetail, useGet } from './types';

const rate = (f: Pick<Figures, 'onTime' | 'late'>) => (f.onTime + f.late ? Math.round((f.onTime / (f.onTime + f.late)) * 100) : null);
const many = (n: number, one: string, more = `${one}s`) => `${num(n)} ${n === 1 ? one : more}`;
const Nothing = ({ children }: { children: ReactNode }) => <p className="py-10 text-center text-sm text-muted">{children}</p>;

export function TenantOverview({ tenant: t, insights: i, busy }: { tenant: TenantDetail; insights?: Insights; busy: boolean }) {
  const [measure, setMeasure] = useState<'orderValue' | 'orders'>('orderValue');
  if (!i) return <div className="space-y-5"><Skeleton className="h-32 w-full" /><Skeleton className="h-72 w-full" /><Skeleton className="h-72 w-full" /></div>;
  const has = (key: string) => i.features.some((f) => f.key === key);
  const cash = (n: number) => money(n, i.currency);
  const [onTime, wasOnTime] = [rate(i.now), rate(i.before)];
  const room = (max: number | null) => (max === null ? '' : ` of ${num(max)} allowed`);
  const invited = i.people.invited ? `, ${i.people.invited} invited` : '';
  const each = i.interval === 'week' ? 'per week' : 'per day';
  const [orders, shipments, costs, fleet] = [has('orders'), has('shipments'), has('costs'), has('fleet')];
  // Rows stay full whatever features it has: an odd number makes the first card wide.
  const cards = 2 + 2 * Number(orders) + 2 * Number(shipments) + Number(fleet) + Number(costs);
  const used = i.features.filter((f) => f.total !== null);
  return (
    <div aria-busy={busy} className={`space-y-5 transition-opacity ${busy ? 'opacity-60' : ''}`}>
      <Panel title="Health"><Health health={i.health} /></Panel>
      <div className={`stats grid grid-cols-2 gap-3 ${cards % 4 === 1 || cards === 6 ? 'lg:grid-cols-3' : cards > 2 ? 'lg:grid-cols-4' : ''} ${cards % 2 ? '[&>:first-child]:col-span-2' : ''}`}>
        {orders && <StatCard label="Order value" value={cash(i.now.orderValue)} icon={<Banknote />} change={change(i.now.orderValue, i.before.orderValue)} hint={`was ${cash(i.before.orderValue)}`} />}
        {orders && <StatCard label="Orders" value={num(i.now.orders)} icon={<ClipboardList />} change={change(i.now.orders, i.before.orders)} hint={`was ${num(i.before.orders)}`} />}
        {shipments && <StatCard label="Delivered" value={num(i.now.delivered)} icon={<PackageCheck />} change={change(i.now.delivered, i.before.delivered)} hint={`was ${num(i.before.delivered)}`} />}
        {shipments && <StatCard label="On time" value={onTime === null ? '—' : `${onTime}%`} icon={<Timer />} tone={onTime !== null && onTime < 70 ? 'bad' : undefined} hint={wasOnTime === null ? many(i.now.late, 'late delivery', 'late deliveries') : `was ${wasOnTime}%`} />}
        <StatCard label="People active" value={num(i.people.active)} icon={<Users />} hint={`${num(i.people.joined)} joined${invited}${room(t.use.maxUsers)}`} tone={t.use.maxUsers !== null && t.use.users >= t.use.maxUsers ? 'warn' : undefined} />
        <BranchCard tenant={t} />
        {fleet && <StatCard label="Fleet" value={num(i.fleet.vehicles)} icon={<Truck />} hint={`${many(i.fleet.drivers, 'driver')}, ${num(i.fleet.onTheRoad)} on the road`} />}
        {costs && <StatCard label="Delivery costs" value={cash(i.now.costs)} icon={<Wallet />} change={change(i.now.costs, i.before.costs)} goodWhen="down" hint={`was ${cash(i.before.costs)}`} />}
      </div>

      {orders && (
        <ChartPanel
          title={measure === 'orders' ? 'Orders' : 'Order value'}
          subtitle={`${each}, cancelled left out`}
          action={<Segmented label="Show" value={measure} onChange={setMeasure} items={[{ value: 'orderValue', label: 'Value' }, { value: 'orders', label: 'Orders' }]} />}
          table={{ headers: ['From', 'Orders', 'Value'], rows: i.trend.map((r) => [day(r.date), r.orders, cash(r.orderValue)]) }}
        >
          {i.now.orders ? <TrendArea key={measure} data={i.trend} dataKey={measure} name={measure === 'orders' ? 'Orders' : 'Order value'} format={measure === 'orders' ? undefined : cash} height={250} /> : <Nothing>No orders in this period.</Nothing>}
        </ChartPanel>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-2 [&>*]:min-w-0">
        <div className="space-y-5">
        {shipments && (
          <ChartPanel title="Deliveries" subtitle={`${each}, on time and late`} table={{ headers: ['From', 'On time', 'Late'], rows: i.trend.map((r) => [day(r.date), r.onTime, r.late]) }}>
            {i.now.onTime + i.now.late ? <OnTimeBars data={i.trend} /> : <Nothing>No deliveries in this period.</Nothing>}
          </ChartPanel>
        )}
        <Panel title="Who does the most">
          {i.busiest.length ? (
            <ul className="space-y-3">
              {i.busiest.map((p) => (
                <li key={p.id} className="flex items-center gap-3 text-sm">
                  <Avatar name={p.fullName} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium text-fg">{p.fullName}</span><span className="text-xs text-muted">Last {ago(p.last)}</span></span>
                  <span className="shrink-0 tabular-nums text-muted"><b className="font-semibold text-fg">{num(p.actions)}</b> {p.actions === 1 ? 'action' : 'actions'}</span>
                </li>
              ))}
            </ul>
          ) : <Nothing>Nobody did anything in this period.</Nothing>}
        </Panel>
        </div>
        <div className="space-y-5 empty:hidden">
        {orders && <Panel title="Where its orders stand"><Standing rows={i.orderStatus} empty="No orders in this period." /></Panel>}
        {shipments && <Panel title="Where its shipments stand"><Standing rows={i.shipmentStatus} empty="No shipments in this period." /></Panel>}
        </div>
      </div>

      {(orders || shipments) && (
        <Panel pad={false} title="Branches">
          <DataTable
            rows={i.branches}
            rowKey={(b) => b.id}
            columns={[
              { key: 'name', header: 'Branch', cell: (b) => <span className="font-medium">{b.name}</span> },
              ...(orders ? [{ key: 'orders', header: 'Orders', align: 'right' as const, cell: (b: Insights['branches'][number]) => num(b.orders) }, { key: 'value', header: 'Order value', align: 'right' as const, cell: (b: Insights['branches'][number]) => cash(b.value) }] : []),
              ...(shipments ? [{ key: 'delivered', header: 'Delivered', align: 'right' as const, cell: (b: Insights['branches'][number]) => num(b.delivered) }, { key: 'onTime', header: 'On time', align: 'right' as const, cell: (b: Insights['branches'][number]) => (rate(b) === null ? '—' : `${rate(b)}%`) }] : []),
            ]}
            empty={<EmptyState title="No branches yet">A branch shows here once it is added.</EmptyState>}
          />
        </Panel>
      )}

      <Panel pad={false} title="How it uses its features">
        <DataTable
          rows={used}
          rowKey={(f) => f.key}
          columns={[
            { key: 'name', header: 'Feature', cell: (f) => <span className="font-medium">{f.name}</span> },
            { key: 'total', header: 'Records', align: 'right', cell: (f) => num(f.total!) },
            { key: 'added', header: 'New in this period', align: 'right', cell: (f) => num(f.added!) },
            { key: 'last', header: 'Last added', cell: (f) => (f.last ? ago(f.last) : <Badge tone="warn">Never used</Badge>) },
          ]}
          empty={<EmptyState title="No features yet">Give it a sector pack under Packs & plan.</EmptyState>}
        />
      </Panel>
    </div>
  );
}

function BranchCard({ tenant: { use } }: { tenant: TenantDetail }) {
  return <StatCard label="Branches" value={num(use.branches)} icon={<MapPin />} hint={use.maxBranches === null ? 'No limit' : `Of ${num(use.maxBranches)} allowed`} tone={use.maxBranches !== null && use.branches >= use.maxBranches ? 'warn' : undefined} />;
}

/** For someone who may see the business but not its analytics: how much of its limits it uses. */
export function TenantRoom({ tenant: t }: { tenant: TenantDetail }) {
  const invited = t.use.users - t.people;
  return (
    <div className="stats grid grid-cols-2 gap-3">
      <StatCard label="People" value={num(t.people)} icon={<Users />} hint={`${invited > 0 ? `${num(invited)} invited. ` : ''}${t.use.maxUsers === null ? 'No limit' : `${num(t.use.maxUsers)} allowed`}`} tone={t.use.maxUsers !== null && t.use.users >= t.use.maxUsers ? 'warn' : undefined} />
      <BranchCard tenant={t} />
    </div>
  );
}

const Standing = ({ rows, empty }: { rows: { status: string; count: number }[]; empty: string }) => (rows.length ? <RankBars rows={rows.map((r) => ({ name: words(r.status), value: r.count }))} max={rows.reduce((n, r) => n + r.count, 0)} /> : <Nothing>{empty}</Nothing>);

const MARK = { good: { I: CheckCircle2, look: 'text-ok', say: 'Good' }, watch: { I: CircleAlert, look: 'text-warn', say: 'Watch' }, bad: { I: CircleX, look: 'text-bad', say: 'Needs help' } };

/** The narrow column: who to call, what it has, what it pays, what it asked. */
export function TenantSide({ tenant: t, onTab }: { tenant: TenantDetail; onTab: (t: 'people' | 'billing') => void }) {
  const { can } = usePlatform();
  const on = t.features.filter((f) => f.on);
  return (
    <>
      <Panel title="Contact">
        <div className="flex items-center gap-3">
          <Avatar name={t.owner?.fullName ?? t.name} />
          <div className="min-w-0 text-sm"><p className="font-medium text-fg">{t.owner?.fullName ?? 'No owner yet'}</p><p className="text-xs text-muted">{t.owner ? 'Owner' : 'The first admin to join becomes the owner'}</p></div>
        </div>
        {t.owner && (
          <dl className="mt-4 space-y-4 text-sm">
            <Fact label="Email"><TextLink href={`mailto:${t.owner.email}`}>{t.owner.email}</TextLink></Fact>
            <Fact label="Phone">{t.owner.phone && <TextLink href={`tel:${t.owner.phone}`}>{t.owner.phone}</TextLink>}</Fact>
          </dl>
        )}
        <button type="button" onClick={() => onTab('people')} className={LINK}>See all its people</button>
      </Panel>
      {can('billing.view') && <Money id={t.id} onTab={onTab} />}
      <Panel title="What it has">
        <dl className="space-y-4 text-sm">
          <Fact label="Plan">{t.plan ? `${t.plan}${priceOf(t) && `, ${priceOf(t)}`}` : 'No plan'}</Fact>
          <Fact label="Sector packs"><PackDots packs={t.packs} /></Fact>
          <Fact label="Kind of business">{t.modelNames.join(', ')}</Fact>
          <Fact label={many(on.length, 'feature')}><span className="flex flex-wrap gap-1.5 pt-1">{on.map((f) => <Badge key={f.key} dot={false}>{f.name}</Badge>)}</span></Fact>
        </dl>
      </Panel>
      {can('support.view') && <Asked id={t.id} />}
    </>
  );
}

const LINK = 'mt-4 rounded text-sm font-medium text-fg underline decoration-brand decoration-2 underline-offset-4 outline-none hover:decoration-fg focus-visible:ring-2 focus-visible:ring-brand';

function Health({ health: { score, checks } }: { health: Insights['health'] }) {
  if (score === null) return <p className="text-sm text-muted">Nothing to judge by yet. This fills in once its people join and start working.</p>;
  const mark = score >= 75 ? 'good' : score >= 45 ? 'watch' : 'bad';
  return (
    <div className="flex flex-col gap-6 md:flex-row md:items-center md:gap-8">
      <div className="flex shrink-0 items-center gap-4">
        <svg viewBox="0 0 80 80" className={`h-20 w-20 shrink-0 -rotate-90 ${MARK[mark].look}`} aria-hidden>
          <circle cx="40" cy="40" r="33" fill="none" stroke="var(--line)" strokeWidth="8" />
          {score > 0 && <circle cx="40" cy="40" r="33" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" pathLength={100} strokeDasharray={`${score} 100`} />}
        </svg>
        <div>
          <p className="text-3xl font-semibold tabular-nums tracking-tight text-fg">{score}<span className="text-sm font-normal text-muted"> of 100</span></p>
          <p className={`text-sm font-medium ${MARK[mark].look}`}>{mark === 'good' ? 'Doing well' : mark === 'watch' ? 'Keep an eye on it' : 'Needs help'}</p>
        </div>
      </div>
      <ul className="grid flex-1 gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
        {checks.map((c) => {
          const { I, look, say } = MARK[c.mark];
          return (
            <li key={c.key} className="flex gap-2.5 text-sm">
              <I role="img" aria-label={say} className={`mt-0.5 h-4 w-4 shrink-0 ${look}`} />
              <span><span className="block font-medium text-fg">{c.name}</span><span className="text-xs text-muted">{c.text}</span></span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Money({ id, onTab }: { id: string; onTab: (t: 'billing') => void }) {
  const { data: a, error } = useGet<AccountDetail>(`/platform/billing/accounts/${id}`);
  return (
    <Panel title="Money">
      {error ? <p className="text-sm text-muted">{error}</p> : !a ? <Skeleton className="h-24 w-full" /> : (
        <dl className="space-y-4 text-sm">
          <Fact label="Paid so far">{a.received.length ? a.received.map((r) => exactMoney(r.amount, r.currency)).join(' + ') : 'Nothing yet'}</Fact>
          <Fact label="Owes">{a.owing.length ? <span className="text-bad">{owingText(a.owing)}</span> : 'Nothing'}</Fact>
          <Fact label="Next invoice">{a.nextInvoiceOn ? `${exactMoney(a.next.total, a.next.currency)} on ${day(a.nextInvoiceOn)}` : 'None planned'}</Fact>
        </dl>
      )}
      <button type="button" onClick={() => onTab('billing')} className={LINK}>See its billing</button>
    </Panel>
  );
}

function Asked({ id }: { id: string }) {
  const { data, error } = useGet<{ data: { id: string; number: string; subject: string; status: string; lastMessageAt: string }[]; total: number }>(`/platform/support?tenantId=${id}&limit=3`);
  return (
    <Panel title="Support" action={data && <Badge dot={false}>{many(data.total, 'request')}</Badge>}>
      {error ? <p className="text-sm text-muted">{error}</p> : !data ? <Skeleton className="h-16 w-full" /> : data.total ? (
        <>
          <ul className="space-y-3">{data.data.map((r) => <li key={r.id} className="text-sm"><TextLink href={`/platform/support/${r.id}`}>{r.subject}</TextLink><span className="mt-1 block text-xs text-muted">{r.number} · {words(r.status)} · {ago(r.lastMessageAt)}</span></li>)}</ul>
          <p className="mt-4 text-sm"><TextLink href={`/platform/support?tenantId=${id}`}>See them all</TextLink></p>
        </>
      ) : <p className="text-sm text-muted">It hasn&apos;t asked for anything.</p>}
    </Panel>
  );
}
