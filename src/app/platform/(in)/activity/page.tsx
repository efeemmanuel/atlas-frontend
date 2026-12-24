/** Everything platform admins did: the figures, filters, and the days. */
'use client';
import { Building2, ListChecks, ShieldAlert, UsersRound } from 'lucide-react';
import { ActivityFeed, Kind, KINDS } from '@/components/platform/activity-list';
import { usePlatform } from '@/components/platform/session';
import { useGet } from '@/components/platform/types';
import { ActiveFilters, DATE_PRESETS, EmptyState, Input, ListSelect, PageHeader, Panel, presetLabel, presetRange, QuickFilters, SearchBox, SearchSelect, Select, StatCard, StatStrip, Toolbar, useUrlFilters } from '@/components/ui';
import { num } from '@/lib/format';

interface Summary { total: number; businesses: number; people: number; kinds: Record<Kind, number>; admins: { id: string; name: string; count: number }[]; tenant: string | null }
/** The first moment of a day here, `add` days on. */
const start = (day: string, add = 0) => {
  if (!day) return '';
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d + add).toISOString();
};

export default function ActivityPage() {
  const { can } = usePlatform();
  const F = useUrlFilters({ q: '', kind: '', adminId: '', tenantId: '', when: '', from: '', to: '' });
  const v = F.values;
  const dates = presetRange(v.when, v.from, v.to);
  const shared = { q: v.q, adminId: v.adminId, tenantId: v.tenantId, since: start(dates.from), until: start(dates.to, 1) };
  const s = useGet<Summary>(`/platform/activity/summary?${new URLSearchParams(Object.entries(shared).filter(([, x]) => x))}`).data;
  const period = v.when ? presetLabel(v.when, v.from, v.to) : 'Since the start';
  const admin = s?.admins.find((a) => a.id === v.adminId)?.name;
  const chosen = [
    v.adminId && { key: 'admin', label: `Who: ${admin ?? 'chosen person'}`, onRemove: () => F.set({ adminId: '' }) },
    v.tenantId && { key: 'tenant', label: `Business: ${s?.tenant ?? 'chosen'}`, onRemove: () => F.set({ tenantId: '' }) },
    v.when && { key: 'when', label: `When: ${period}`, onRemove: () => F.set({ when: '', from: '', to: '' }) },
  ].filter((x) => !!x);
  return (
    <div>
      <PageHeader title="Activity" subtitle="Everything platform admins did, here and inside businesses" />
      <StatStrip>
        <StatCard label="Things done" value={s ? num(s.total) : '—'} hint={period} icon={<ListChecks />} />
        <StatCard label="Platform admins" value={s ? num(s.people) : '—'} hint="Who did them" icon={<UsersRound />} />
        <StatCard label="Businesses" value={s ? num(s.businesses) : '—'} hint="Changed or gone into" icon={<Building2 />} />
        <StatCard label="Sign-in trouble" value={s ? num(s.kinds.trouble) : '—'} hint="Wrong tries and lock-outs" icon={<ShieldAlert />} tone={s?.kinds.trouble ? 'warn' : undefined} />
      </StatStrip>
      <Panel pad={false}>
        <Toolbar tiles={false} search={<div className="flex w-full xl:w-96"><SearchBox value={v.q} onChange={(q) => F.set({ q })} placeholder="Search person, business, number or email" /></div>}>
          <div className="w-44"><ListSelect label="Who" hideLabel none="Everyone" options={(s?.admins ?? []).map((a) => ({ id: a.id, label: a.name, note: num(a.count) }))} value={v.adminId} onChange={(adminId) => F.set({ adminId })} /></div>
          {can('businesses.view') && (
            <div className="w-44">
              <SearchSelect label="Business" hideLabel none="Every business" placeholder="Search name or email" url={(q) => `/platform/tenants?sort=name&q=${q}`} toOption={(t) => ({ id: t.id, label: t.name })} value={v.tenantId ? { id: v.tenantId, label: s?.tenant ?? '…' } : null} onChange={(o) => F.set({ tenantId: o?.id ?? '' })} />
            </div>
          )}
          <div className="w-40"><Select aria-label="When" value={v.when} onChange={(e) => F.set({ when: e.target.value, from: '', to: '' })}>{DATE_PRESETS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}</Select></div>
          {v.when === 'custom' && <><Input type="date" aria-label="From" value={v.from} max={v.to || undefined} onChange={(e) => F.set({ from: e.target.value })} /><Input type="date" aria-label="To" value={v.to} min={v.from || undefined} onChange={(e) => F.set({ to: e.target.value })} /></>}
        </Toolbar>
        <QuickFilters value={v.kind} onChange={(kind) => F.set({ kind })} items={[{ value: '', label: 'Everything', count: s?.total }, ...Object.entries(KINDS).filter(([k]) => s?.kinds[k as Kind] || v.kind === k).map(([value, k]) => ({ value, label: k.label, count: s?.kinds[value as Kind], tone: value === 'trouble' ? ('bad' as const) : undefined }))]} />
        <ActiveFilters items={chosen} onClear={() => F.set({ adminId: '', tenantId: '', when: '', from: '', to: '' })} />
        <div className="border-t border-line">
          <ActivityFeed filters={{ ...shared, kind: v.kind }} empty={<EmptyState title={Object.values(v).some(Boolean) ? 'Nothing matches' : 'Nothing yet'}>{Object.values(v).some(Boolean) ? 'Try another search or fewer filters.' : 'What platform admins do shows here.'}</EmptyState>} />
        </div>
      </Panel>
    </div>
  );
}
