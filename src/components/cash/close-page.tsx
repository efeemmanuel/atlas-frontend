/** Close the day: what every rider still has, and what waits for the office. A tab of Today. The API counts; this screen only shows it. */
'use client';
import { CheckCircle2, Circle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useLive, withQuery } from '@/components/command/data';
import { Badge, Button, DataTable, EmptyState, Notice, PageHeader, Panel, Skeleton, StatCard, StatStrip, TextLink } from '@/components/ui';
import { exactMoney, money } from '@/lib/format';
import { useSession } from '@/lib/session';
import { TodayTabs } from './panels';
import { useCashRights } from './types';

interface RiderDay {
  driverId: string | null; who: string; delivered: number; failedToday: number; road: number; back: number; cash: number; counting: number; transfers: number; short: number;
  /** Null: this person may not see what riders earn. */
  earned: number | null; owed: number | null;
}
interface CloseDay {
  currency: string; riders: RiderDay[]; unpriced: { id: string; number: string; client: string }[];
  open: { counts: number; transfers: number; transferSum: number; clients: number; clientSum: number; riders: number | null; riderSum: number | null; bills: number | null; billSum: number | null; unpriced: number | null; failed: number; waiting: number; collected: number; delivered: number };
}
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

/** Goods first: money is only complete once nothing is out any more. */
function State({ r }: { r: RiderDay }) {
  if (r.road) return <Badge tone="info">Still out</Badge>;
  if (r.back) return <Badge tone="warn">Has goods to bring back</Badge>;
  if (r.cash) return <Badge tone="warn">Has cash to hand in</Badge>;
  if (r.counting) return <Badge tone="warn">Second count</Badge>;
  return r.short ? <Badge tone="bad">Money is missing</Badge> : <Badge tone="ok">Finished</Badge>;
}

export function ClosePage() {
  const s = useSession();
  const may = useCashRights();
  const router = useRouter();
  const { data: x, error } = useLive<CloseDay>(withQuery('/day/close', { branchId: s.branchId }), 30);
  const cur = x?.currency ?? s.branding.currency, o = x?.open;
  const sum = (k: 'cash' | 'short') => Math.round((x?.riders ?? []).reduce((n, r) => n + r[k] * 100, 0)) / 100;
  const held = sum('cash'), short = sum('short'), pay = x?.riders.some((r) => r.earned !== null && (r.earned || r.owed));
  const give = (r: RiderDay) => new URLSearchParams(r.driverId ? { driver: r.driverId, name: r.who } : { carrier: r.who });
  const unfinished = x?.riders.filter((r) => r.road || r.back || r.cash || r.counting).length ?? 0;
  /** `n` null: not for this person. */
  const jobs = o && x ? ([
    { n: o.waiting, todo: `${many(o.waiting, 'delivery', 'deliveries')} for today did not leave`, done: 'Everything for today has left', href: '/today?show=waiting', go: 'Look' },
    { n: o.failed, todo: `${many(o.failed, 'delivery', 'deliveries')} failed: try again or bring it back${s.branding.switches.clients ? ' to the client' : ''}`, done: 'No failed delivery waits', href: '/today?show=failed', go: 'Decide' },
    { n: o.counts, todo: `${many(o.counts, 'cash count waits', 'cash counts wait')} for a second person`, done: 'No cash waits for a second count', href: '/today/cash?tab=counts', go: 'Count' },
    { n: o.transfers, todo: `${many(o.transfers, 'transfer')} of ${exactMoney(o.transferSum, cur)} to look up in the bank`, done: 'No transfer waits to be looked up', href: '/today/cash?tab=transfers', go: 'Check' },
    { n: o.clients, todo: `${exactMoney(o.clientSum, cur)} is ready to pay to ${many(o.clients, 'client')}`, done: 'No client waits for their money', href: '/today/cash?tab=clients', go: 'Pay' },
    { n: o.riders, todo: `${exactMoney(o.riderSum ?? 0, cur)} is owed to ${many(o.riders ?? 0, 'rider')}`, done: 'No rider waits for pay', href: '/today/pay', go: 'Pay' },
    { n: o.unpriced, todo: `${many(o.unpriced ?? 0, 'delivery has', 'deliveries have')} no price yet`, done: 'Every delivery has a price', links: x.unpriced },
    { n: o.bills, todo: `${exactMoney(o.billSum ?? 0, cur)} of ${many(o.bills ?? 0, 'delivery', 'deliveries')} is not on an invoice`, done: 'Everything is invoiced', href: '/invoices?show=to-invoice', go: 'Invoice' },
  ] as { n: number | null; todo: string; done: string; href?: string; go?: string; links?: CloseDay['unpriced'] }[]).filter((j) => j.n !== null && (s.branding.switches.cashAtDoor || !j.href?.startsWith('/today/cash')) && (s.branding.switches.clients || !(j.href === '/today/cash?tab=clients' || j.href?.startsWith('/invoices') || j.links))) : [];
  const left = jobs.filter((j) => j.n).length;

  return (
    <div>
      <PageHeader title="Close the day" subtitle="Who still has goods or money, and what waits for the office" />
      <TodayTabs at="close" />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      {x && !unfinished && !left && !short && <div className="mb-4"><Notice tone="ok" title="The day is closed">No rider has goods or cash, and nothing waits for the office.</Notice></div>}
      <StatStrip>
        <StatCard label="Delivered today" value={o ? String(o.delivered) : '—'} hint={x ? (unfinished ? `${many(unfinished, 'rider is', 'riders are')} not finished` : 'All riders are finished') : ' '} />
        <StatCard label="Collected today" value={o ? money(o.collected, cur) : '—'} hint="At the door, cash and transfers" about="What was paid at the door today, as the riders wrote it down. Transfers count here before somebody saw them in the bank." />
        <StatCard label="Cash with riders" value={x ? money(held, cur) : '—'} hint={held ? 'Not in the office yet' : 'Nobody holds cash'} tone={held ? 'warn' : undefined} about="All cash riders still hold, also from earlier days." />
        <StatCard label="Missing" value={x ? money(short, cur) : '—'} hint={short ? 'Less than was collected' : 'Nothing is missing'} tone={short ? 'bad' : undefined} about="What was counted was less than what was collected, and it isn't brought or let off yet." />
      </StatStrip>
      <div className="space-y-4">
        <Panel title="Riders" pad={false}>
          <DataTable<RiderDay> rows={x?.riders} loading={!x && !error} rowKey={(r) => r.driverId ?? r.who}
            columns={[
              { key: 'who', header: 'Rider', cell: (r) => <>{r.driverId && s.can('fleet.view') ? <TextLink href={`/drivers/${r.driverId}`}>{r.who}</TextLink> : <span className="font-medium">{r.who}</span>}{!r.driverId && <span className="block text-xs text-muted">From outside</span>}</> },
              { key: 'done', header: 'Delivered', align: 'right', cell: (r) => <>{r.delivered}{r.failedToday > 0 && <span className="block text-xs text-warn">{r.failedToday} not delivered</span>}</> },
              { key: 'goods', header: 'Goods with them', align: 'right', cell: (r) => r.road + r.back || '—' },
              { key: 'cash', header: 'Cash with them', align: 'right', cell: (r) => <span className={`tabular-nums ${r.cash ? 'font-medium' : 'text-muted'}`}>{r.cash ? exactMoney(r.cash, cur) : '—'}</span> },
              ...(short ? [{ key: 'short', header: 'Missing', align: 'right' as const, cell: (r: RiderDay) => <span className={`tabular-nums ${r.short ? 'font-medium text-bad' : 'text-muted'}`}>{r.short ? exactMoney(r.short, cur) : '—'}</span> }] : []),
              ...(pay ? [{ key: 'earned', header: 'Earned today', align: 'right' as const, cell: (r: RiderDay) => <span className="tabular-nums">{r.earned ? exactMoney(r.earned, cur) : '—'}</span> }] : []),
              ...(may.receive ? [{ key: 'do', header: '', align: 'right' as const, cell: (r: RiderDay) => r.cash > 0 && <Button size="sm" variant="secondary" onClick={() => router.push(`/today/cash/give-in?${give(r)}`)}>Take the cash</Button> }] : []),
              { key: 'state', header: 'Status', cell: (r) => <State r={r} /> },
            ]}
            empty={<EmptyState title="No rider was out today">Riders show here from their first delivery of the day.</EmptyState>}
          />
        </Panel>
        <Panel title="For the office" action={x && <span className="text-xs text-muted">{left ? `${left} left` : 'All done'}</span>}>
          {!x && !error && <Skeleton className="h-40 w-full" />}
          <ul className="divide-y divide-line">
            {jobs.map((j) => (
              <li key={j.done} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                {j.n ? <Circle aria-label="To do" className="h-5 w-5 shrink-0 text-warn" /> : <CheckCircle2 aria-label="Done" className="h-5 w-5 shrink-0 text-ok" />}
                <span className={`min-w-0 flex-1 text-sm ${j.n ? 'text-fg' : 'text-muted'}`}>
                  {j.n ? j.todo : j.done}
                  {!!j.n && j.links && <span className="mt-1 flex flex-wrap gap-x-3 text-xs">{j.links.map((d) => <TextLink key={d.id} href={`/shipments/${d.id}`}>{`${d.number}, ${d.client}`}</TextLink>)}</span>}
                </span>
                {!!j.n && j.href && <Button size="sm" variant="secondary" onClick={() => router.push(j.href!)}>{j.go}</Button>}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
