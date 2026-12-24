/** Billing: every invoice, which businesses are billed, and what came in. */
'use client';
import { AlertTriangle, CalendarClock, HandCoins, Plus, Settings2, TrendingUp } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { InvoiceTable } from '@/components/billing/invoice-table';
import { Account, owingText } from '@/components/billing/types';
import { ChartPanel, CountBars } from '@/components/charts';
import { usePlatform } from '@/components/platform/session';
import { CatalogError } from '@/components/platform/setup-fields';
import { TenantMark } from '@/components/platform/tenant-bits';
import { priceOf, useGet } from '@/components/platform/types';
import { Button, DataTable, EmptyState, Notice, PageHeader, Pager, Panel, QuickFilters, SearchBox, Segmented, StatCard, StatStrip, Tabs, TextLink, Toolbar, useUrlFilters } from '@/components/ui';
import { day, exactMoney, money, num } from '@/lib/format';
import { useList } from '@/lib/records';

interface Summary {
  counts: { open: number; overdue: number; notice: number; paid: number; void: number; notBilled: number };
  money: { currency: string; monthly: number; owed: number; late: number; received: number }[];
  months: { currency: string; month: string; received: number }[];
}
const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' });
type Tab = '' | 'businesses' | 'received';

export default function BillingPage() {
  const router = useRouter();
  const { can } = usePlatform();
  const F = useUrlFilters({ tab: '', status: '', q: '', state: '' });
  const tab = F.values.tab as Tab;
  const { data: s, error } = useGet<Summary>('/platform/billing/summary');
  const settings = useGet<{ accountNumber: string }>('/platform/billing/settings');
  const [chosen, setCurrency] = useState('');
  const m = s?.money.find((x) => x.currency === chosen) ?? s?.money[0];
  const months = s?.months.filter((x) => x.currency === m?.currency).map((x) => ({ ...x, label: monthName(x.month) })) ?? [];
  const cash = (n: number) => money(n, m?.currency);

  return (
    <div>
      <PageHeader
        title="Billing"
        subtitle="What businesses owe Atlas, and what came in"
        actions={
          <>
            {s && s.money.length > 1 && <Segmented label="Currency" value={m!.currency} onChange={setCurrency} items={s.money.map((x) => ({ value: x.currency, label: x.currency }))} />}
            <Button variant="secondary" icon={<Settings2 className="h-4 w-4" />} onClick={() => router.push('/platform/billing/settings')}>Settings</Button>
            {can('billing.manage') && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/platform/billing/new')}>New invoice</Button>}
          </>
        }
      />
      {!s || !m ? <CatalogError error={error} /> : (
        <>
          <StatStrip>
            <StatCard label="Income a month" about="What billed businesses pay for their plan and extras. Yearly prices are divided by twelve." value={cash(m.monthly)} hint="Plans and extras of billed businesses, before tax" icon={<TrendingUp />} />
            <StatCard label="Received this month" value={cash(m.received)} hint="Payments recorded" icon={<HandCoins />} />
            <StatCard label="Owed" value={cash(m.owed)} hint={`${num(s.counts.open)} open ${s.counts.open === 1 ? 'invoice' : 'invoices'}`} icon={<CalendarClock />} />
            <StatCard label="Overdue" value={cash(m.late)} hint={`${num(s.counts.overdue)} past the due date`} tone={m.late ? 'bad' : undefined} icon={<AlertTriangle />} />
          </StatStrip>
          <div className="mb-4 space-y-3 empty:hidden">
            {settings.data && !settings.data.accountNumber && <Notice tone="warn" title="Businesses can't see where to pay yet">{can('billing.manage') ? <p>Add the bank account in <TextLink href="/platform/billing/settings">billing settings</TextLink>. It is printed on every invoice.</p> : <p>Ask someone who manages billing to add the bank account.</p>}</Notice>}
            {s.counts.notBilled > 0 && F.values.state !== 'not_billed' && <Notice tone="info" title={`${num(s.counts.notBilled)} ${s.counts.notBilled === 1 ? 'business has' : 'businesses have'} a price but ${s.counts.notBilled === 1 ? 'is' : 'are'} not billed`}><TextLink href="/platform/billing?tab=businesses&state=not_billed">See which, and start billing</TextLink></Notice>}
          </div>
          <div className="mb-4"><Tabs value={tab} onChange={(t) => F.set({ tab: t, status: '', q: '', state: '' })} items={[{ value: '', label: 'Invoices' }, { value: 'businesses', label: 'Businesses' }, { value: 'received', label: 'Money received' }]} /></div>
          {tab === '' && <InvoiceTable side="atlas" F={F} counts={s.counts} />}
          {tab === 'businesses' && <Businesses q={F.values.q} state={F.values.state} set={F.set} notBilled={s.counts.notBilled} />}
          {tab === 'received' && (
            <ChartPanel title="Money received" subtitle={`${m.currency}, by the date it was paid`} table={{ headers: ['Month', 'Received'], rows: months.map((x) => [x.label, exactMoney(x.received, m.currency)]) }}>
              <CountBars data={months} dataKey="received" name="Received" label="label" height={280} format={(n) => exactMoney(n, m.currency)} />
            </ChartPanel>
          )}
        </>
      )}
    </div>
  );
}

function Businesses({ q, state, set, notBilled }: { q: string; state: string; set: (v: { q?: string; state?: string }) => void; notBilled: number }) {
  const { can } = usePlatform();
  const list = useList<Account>('/platform/billing/accounts', { q, state });
  return (
    <Panel pad={false}>
      {list.error && <div className="p-4"><Notice>{list.error}</Notice></div>}
      <Toolbar search={<SearchBox value={q} onChange={(v) => set({ q: v })} placeholder="Search business" />} />
      <QuickFilters value={state} onChange={(v) => set({ state: v })} items={[{ value: '', label: 'All' }, { value: 'billed', label: 'Billed' }, { value: 'not_billed', label: 'Has a price, not billed', count: notBilled }, { value: 'owing', label: 'Owing' }]} />
      <DataTable
        rows={list.rows}
        loading={list.loading}
        rowKey={(a) => a.tenantId}
        rowHref={can('billing.manage') ? (a) => `/platform/tenants/${a.tenantId}/billing` : undefined}
        columns={[
          { key: 'tenant', header: 'Business', cell: (a) => <span className="flex items-center gap-3"><TenantMark tenant={{ name: a.tenant, logoUrl: a.logoUrl }} /><span className="font-medium">{a.tenant}{a.tenantStatus === 'suspended' && <span className="block text-xs font-normal text-bad">Suspended</span>}</span></span> },
          { key: 'plan', header: 'Plan', cell: (a) => (a.plan ? <>{a.plan}<span className="block text-xs text-muted">{priceOf({ price: a.price, currency: a.currency, period: a.period })}</span></> : 'No plan') },
          { key: 'next', header: 'Next invoice', className: 'whitespace-nowrap', cell: (a) => (a.nextInvoiceOn ? day(a.nextInvoiceOn) : <span className="text-muted">{a.price ? 'Not billed' : 'Nothing to bill'}</span>) },
          { key: 'owing', header: 'Owes', className: 'whitespace-nowrap', cell: (a) => (a.owing.length ? <>{owingText(a.owing)}<span className="block text-xs text-muted">Due {day(a.owing[0].oldestDue)}</span></> : '—') },
        ]}
        empty={q || state ? <EmptyState title="No businesses match">Try another search or filter.</EmptyState> : <EmptyState title="No businesses yet">Bring in the first one to start.</EmptyState>}
      />
      <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
    </Panel>
  );
}
