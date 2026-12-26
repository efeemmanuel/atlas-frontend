/** Ticket money: what each person took for tickets, so it can be counted when they bring it in. Second tab of Trips. */
'use client';
import { Banknote, CreditCard, Landmark, Undo2 } from 'lucide-react';
import { withQuery } from '@/components/command/data';
import { useGet } from '@/components/platform/types';
import { DataTable, EmptyState, Notice, PageHeader, Panel, QuickFilters, StatCard, StatStrip, useUrlFilters } from '@/components/ui';
import { day, exactMoney, money, todayIn } from '@/lib/format';
import { useSession } from '@/lib/session';
import { TripTabs } from './tabs';

interface Person { id: string | null; name: string; tickets: number; cash: number; transfer: number; card: number; back: number; cashLeft: number }
interface TicketMoney { from: string; to: string; currency: string; everybody: boolean; people: Person[]; tickets: number; cash: number; transfer: number; card: number; back: number; cashLeft: number }

const before = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

export function TicketMoneyPage() {
  const s = useSession();
  const F = useUrlFilters({ days: 'today' });
  const today = todayIn(s.branding.timezone);
  const range = { today: [today, today], yesterday: [before(today, 1), before(today, 1)], week: [before(today, 6), today], month: [before(today, 29), today] }[F.values.days] ?? [today, today];
  const { data: m, error } = useGet<TicketMoney>(withQuery('/bus-trips/money', { from: range[0], to: range[1], branchId: s.branchId }));
  const cur = m?.currency ?? s.branding.currency;
  const cash = (n: number) => <span className="tabular-nums">{n ? exactMoney(n, cur) : '—'}</span>;
  return (
    <div>
      <PageHeader title="Ticket money" subtitle={m && !m.everybody ? 'What you took for tickets yourself' : 'What each person took for tickets'} />
      <TripTabs at="money" />
      <StatStrip>
        <StatCard label="Cash to bring in" value={m ? money(m.cashLeft, cur) : '—'} hint={m?.back ? 'After paying back' : ' '} icon={<Banknote />} about="Cash taken for tickets, less cash given back. Count it against this when somebody finishes work." />
        <StatCard label="Transfers" value={m ? money(m.transfer, cur) : '—'} hint="Look them up in the bank" icon={<Landmark />} />
        <StatCard label="Card" value={m ? money(m.card, cur) : '—'} hint=" " icon={<CreditCard />} />
        <StatCard label="Paid back" value={m ? money(m.back, cur) : '—'} hint="For cancelled tickets" icon={<Undo2 />} />
      </StatStrip>
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <Panel pad={false}>
        <div className="pt-4"><QuickFilters value={F.values.days} onChange={(days) => F.set({ days })} items={[{ value: 'today', label: 'Today' }, { value: 'yesterday', label: 'Yesterday' }, { value: 'week', label: 'Last 7 days' }, { value: 'month', label: 'Last 30 days' }]} /></div>
        <DataTable<Person>
          rows={m?.people} loading={!m && !error} rowKey={(p) => p.id ?? p.name}
          columns={[
            { key: 'who', header: 'Who took it', cell: (p) => <><span className="font-medium">{p.name}</span><span className="block text-xs text-muted">{p.tickets} {p.tickets === 1 ? 'ticket' : 'tickets'}</span></> },
            { key: 'cash', header: 'Cash', align: 'right', cell: (p) => cash(p.cash) },
            { key: 'transfer', header: 'Transfer', align: 'right', cell: (p) => cash(p.transfer) },
            { key: 'card', header: 'Card', align: 'right', cell: (p) => cash(p.card) },
            { key: 'back', header: 'Paid back', align: 'right', cell: (p) => cash(p.back) },
            { key: 'left', header: 'Cash to bring in', align: 'right', about: 'Cash taken, less cash given back. Below zero: they paid somebody back with money of the business.', cell: (p) => <span className="font-semibold tabular-nums">{exactMoney(p.cashLeft, cur)}</span> },
          ]}
          empty={<EmptyState title="No ticket money here">{m && (m.from === m.to ? `Nobody took money for tickets on ${day(m.from)}.` : 'Nobody took money for tickets in these days.')}</EmptyState>}
        />
      </Panel>
    </div>
  );
}
