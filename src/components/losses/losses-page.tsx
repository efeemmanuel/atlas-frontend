/** Damage and losses: what was reported, what waits for you, and how it ended. */
'use client';
import { Ban, CircleAlert, Hourglass, Image as Photo, Plus, UserCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useGet } from '@/components/platform/types';
import { useCanAdjust } from '@/components/stock/pickers';
import { Model } from '@/components/three/lazy';
import { Badge, Button, DataTable, EmptyState, Notice, PageHeader, Pager, Panel, QuickFilters, Select, StatCard, StatStrip, TextLink, Toolbar, useUrlFilters } from '@/components/ui';
import { ago, num } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';
import { LOSS_TONES, LOSS_TYPES, LOSS_WORDS, LossRow, LossSummary } from './types';

export function LossesPage() {
  const s = useSession();
  const router = useRouter();
  const F = useUrlFilters({ show: '', type: '', limit: '20' }, 'losses');
  const v = F.values;
  const { data: n } = useGet<LossSummary>(`/losses/summary${s.branchId ? `?branchId=${s.branchId}` : ''}`);
  const list = useList<LossRow>('/losses', { show: v.show, type: v.type, branchId: s.branchId }, Number(v.limit) || 20);
  const on = s.branding.protection.losses;
  const canReport = useCanAdjust();
  const report = on && canReport && <ReportButton onClick={() => router.push('/losses/new')} />;

  return (
    <div>
      <PageHeader title="Damage & losses" subtitle="One person reports it, somebody else decides. Only then does stock change." actions={report} />
      <StatStrip>
        <StatCard label="Waiting for you" value={n?.mine ?? '—'} hint="To look at or decide" icon={<UserCheck />} tone={n?.mine ? 'warn' : undefined} />
        <StatCard label="Not decided yet" about="The goods stay in stock but nobody can use them until somebody decides about the report." value={n?.open ?? '—'} hint="The goods are held meanwhile" icon={<Hourglass />} />
        <StatCard label="Losses approved" value={n?.approved ?? '—'} hint={n ? `${n.rejected} refused, in 30 days` : 'In 30 days'} icon={<Ban />} />
        <StatCard label="Second person disagreed" value={n?.doubted ?? '—'} hint="In 30 days" icon={<CircleAlert />} tone={n?.doubted ? 'bad' : undefined} />
      </StatStrip>
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar>
          <div className="w-44">
            <Select aria-label="Type" value={v.type} onChange={(e) => F.set({ type: e.target.value })}>
              <option value="">All types</option>
              {Object.entries(LOSS_TYPES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </Select>
          </div>
        </Toolbar>
        <QuickFilters value={v.show} onChange={(show) => F.set({ show })} items={[
          { value: '', label: 'All' }, { value: 'mine', label: 'Waiting for me', count: n?.mine, tone: 'warn' }, { value: 'open', label: 'Not decided', count: n?.open },
          { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Refused' }, { value: 'cancelled', label: 'Taken back' },
        ]} />
        <DataTable
          rows={list.rows} loading={list.loading} rowKey={(r) => r.id} rowHref={(r) => `/losses/${r.id}`}
          columns={[
            { key: 'number', header: 'Report', cell: (r) => <><span className="font-medium">{r.number}</span><span className="block text-xs text-muted">{ago(r.createdAt)}{r.reportedBy && ` by ${r.reportedBy}`}</span></> },
            { key: 'goods', header: 'Goods', cell: (r) => <>{r.goods[0]?.product}{r.goods.length > 1 && ` and ${r.goods.length - 1} more`}<span className="block text-xs text-muted">{r.goods[0] && `${num(Math.abs(r.goods[0].change))} ${r.goods[0].unit} ${r.type === 'count' ? (r.goods[0].change < 0 ? 'short' : 'over') : ''}`}</span></> },
            { key: 'type', header: 'What', cell: (r) => <>{LOSS_TYPES[r.type]}<span className="flex items-center gap-1.5 text-xs text-muted">{r.reason}{r.photos > 0 && <><Photo className="size-3.5" aria-hidden /> {r.photos}<span className="sr-only">{r.photos === 1 ? 'photo' : 'photos'}</span></>}</span></> },
            { key: 'place', header: 'Warehouse', cell: (r) => r.location },
            { key: 'status', header: 'Status', cell: (r) => <><Badge tone={LOSS_TONES[r.status]}>{LOSS_WORDS[r.status]}</Badge>{(r.witnessAgrees === false || r.decidedBy) && <span className={`mt-1 block text-xs ${r.witnessAgrees === false ? 'text-bad' : 'text-muted'}`}>{r.witnessAgrees === false ? 'Second person disagreed' : `by ${r.decidedBy}`}</span>}</> },
          ]}
          empty={v.show || v.type
            ? <EmptyState title="No reports match" action={<Button variant="secondary" onClick={() => F.reset(['limit'])}>Clear filters</Button>}>Try another filter.</EmptyState>
            : <EmptyState art={<Model kind="parcel" show3d={s.branding.show3d} motion={s.motion} size={120} />} title={on ? 'Nothing reported yet' : 'Reporting is switched off'} action={report}>
                {on ? 'When goods are damaged, missing or found, report them here.' : <>Damage and losses change stock at once, by one person. {s.can('settings.manage') ? <TextLink href="/settings?tab=protection">Switch on reporting</TextLink> : 'Somebody who manages settings can switch on reporting.'}</>}
              </EmptyState>}
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} onLimit={(l) => F.set({ limit: String(l) })} />
      </Panel>
    </div>
  );
}

const ReportButton = ({ onClick }: { onClick: () => void }) => <Button icon={<Plus className="h-4 w-4" />} onClick={onClick}>Report damage or loss</Button>;
