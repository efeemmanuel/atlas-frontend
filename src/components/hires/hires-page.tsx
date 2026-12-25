/** Vehicles given out: who has which one, what they owe, and who is late. Second tab of Vehicles. */
'use client';
import { AlarmClock, HandCoins, KeyRound, Plus, Wallet } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ExportButton } from '@/components/exports/export-button';
import { useGet } from '@/components/platform/types';
import { Model } from '@/components/three/lazy';
import { Button, DataTable, EmptyState, Notice, PageHeader, Pager, Panel, QuickFilters, SearchBox, StatCard, StatStrip, Toolbar, useUrlFilters } from '@/components/ui';
import { day, exactMoney, money, todayIn, words } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';
import { PayHireDialog } from './dialogs';
import { VehicleTabs } from './panels';
import { Hire, HireBadge, HireSummary, useHireRights } from './types';

export function HiresPage() {
  const s = useSession();
  const router = useRouter();
  const may = useHireRights();
  const F = useUrlFilters({ q: '', show: 'running', limit: '20' });
  const { q, show } = F.values;
  const [paying, setPaying] = useState<Hire | null>(null);
  const filters = { search: q, show: show === 'all' ? '' : show, branchId: s.branchId };
  const list = useList<Hire>('/hires', filters, Number(F.values.limit) || 20);
  const sum = useGet<HireSummary>(`/hires/summary${s.branchId ? `?branchId=${s.branchId}` : ''}`);
  const t = sum.data, cur = t?.currency ?? s.branding.currency;
  const add = may.manage && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/vehicles/given-out/new')}>Give out a vehicle</Button>;

  return (
    <div>
      <PageHeader title="Vehicles" subtitle="Who has which vehicle, what they owe and who is late" actions={<><ExportButton list="hires" filters={filters} count={list.total} />{add}</>} />
      <VehicleTabs at="given-out" />
      <StatStrip>
        <StatCard label="Given out" value={t?.running ?? '—'} hint={t ? `${t.running - t.clients} with drivers, ${t.clients} with clients` : ' '} icon={<KeyRound />} />
        <StatCard label="Owed to you" value={t ? money(t.owed, cur) : '—'} hint="Every payment day up to today" icon={<HandCoins />} about="Every payment day up to today that isn't paid or let off, also from vehicles that came back already." />
        <StatCard label="Late" value={t ? money(t.late, cur) : '—'} hint={t ? (t.lateCount ? `${t.lateCount} late` : 'Nobody is late') : ' '} icon={<AlarmClock />} tone={t?.late ? 'bad' : undefined} />
        <StatCard label="Received this month" value={t ? money(t.received, cur) : '—'} hint="Payments recorded" icon={<Wallet />} />
      </StatStrip>
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={q} onChange={(v) => F.set({ q: v })} placeholder="Search vehicle, driver, client or number" />} />
        <QuickFilters value={show} onChange={(v) => F.set({ show: v })} items={[
          { value: 'running', label: 'Out now', count: t?.running }, { value: 'late', label: 'Late', count: t?.lateCount, tone: 'bad' }, { value: 'back', label: 'Should be back', count: t?.back, tone: 'warn' }, { value: 'ended', label: 'Came back' }, { value: 'all', label: 'All', count: t?.total },
        ]} />
        <DataTable<Hire>
          rows={list.rows} loading={list.loading} rowKey={(h) => h.id} rowHref={(h) => `/vehicles/given-out/${h.id}`}
          columns={[
            { key: 'vehicle', header: 'Vehicle', cell: (h) => <><span className="font-medium">{h.vehicle}</span><span className="block text-xs text-muted">{words(h.vehicleType)}</span></> },
            { key: 'who', header: 'Who has it', cell: (h) => <>{h.who}<span className="block text-xs text-muted">{h.to === 'client' ? 'Client' : 'Driver'}</span></> },
            { key: 'terms', header: 'Pays', cell: (h) => <><span className="tabular-nums">{exactMoney(h.amount, h.currency)}</span><span className="block text-xs text-muted">every {h.every}</span></> },
            { key: 'since', header: 'Since', cell: (h) => <>{day(h.startsOn)}{h.endedOn ? <span className="block text-xs text-muted">Back {day(h.endedOn)}</span> : h.endsOn && <span className={`block text-xs ${h.backLate ? 'text-warn' : 'text-muted'}`}>Until {day(h.endsOn)}</span>}</> },
            { key: 'next', header: 'Next payment', cell: (h) => (h.nextDueOn ? day(h.nextDueOn) : '—') },
            { key: 'owed', header: 'Owes now', align: 'right', cell: (h) => <><span className={`tabular-nums ${h.owed ? 'font-medium' : 'text-muted'}`}>{h.owed ? exactMoney(h.owed, h.currency) : '—'}</span>{h.lateSince && <span className="block text-xs text-bad">Since {day(h.lateSince)}</span>}</> },
            { key: 'status', header: 'Status', cell: (h) => <HireBadge hire={h} /> },
            ...(may.pay ? [{ key: 'pay', header: '', align: 'right' as const, cell: (h: Hire) => h.owed > 0 && <span onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}><Button size="sm" variant="secondary" onClick={() => setPaying(h)}>Record payment</Button></span> }] : []),
          ]}
          empty={q || show !== 'running' ? <EmptyState title={show === 'late' && !q ? 'Nobody is late' : 'Nothing here'} action={<Button variant="secondary" onClick={() => F.reset(['limit'])}>Show what is out now</Button>}>{show === 'late' && !q ? 'Everybody paid what was due before today.' : 'Try another search or filter.'}</EmptyState>
            : <EmptyState art={<Model kind="van" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="No vehicle is given out" action={add}>Give one to a driver who pays you for it, or to a client for some days, weeks or months. Atlas keeps what they owe.</EmptyState>}
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>
      {paying && <PayHireDialog hire={paying} today={todayIn(s.branding.timezone)} onClose={() => setPaying(null)} onDone={() => { setPaying(null); list.reload(); sum.reload(); }} />}
    </div>
  );
}
