/** The platform admin's first screen: how many businesses, how they are doing, and who just joined. */
'use client';
import { Building2, CirclePause, Moon, Plus, Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ChartPanel, CountBars } from '@/components/charts';
import { usePlatform } from '@/components/platform/session';
import { PackDots, StateBadge, TenantMark } from '@/components/platform/tenant-bits';
import { CatalogError } from '@/components/platform/setup-fields';
import { Tenant, useGet } from '@/components/platform/types';
import { Button, DataTable, EmptyState, PageHeader, Panel, StatCard, StatStrip, TextLink } from '@/components/ui';
import { ago, num } from '@/lib/format';

interface Overview { total: number; newThisMonth: number; active: number; quiet: number; waiting: number; suspended: number; people: number; newest: Tenant[]; months: { month: string; tenants: number }[] }
const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' });

export default function OverviewPage() {
  const router = useRouter();
  const { can } = usePlatform();
  const { data: o, error } = useGet<Overview>('/platform/overview');
  const months = o?.months.map((m) => ({ ...m, label: monthName(m.month) })) ?? [];
  return (
    <div>
      <PageHeader title="Overview" subtitle="Every business on Atlas" actions={can('businesses.create') && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/platform/tenants/new')}>Bring in a business</Button>} />
      {!o ? <CatalogError error={error} /> : (
        <>
          <StatStrip>
            <StatCard label="Businesses" value={num(o.total)} hint={`${num(o.newThisMonth)} new this month · ${num(o.people)} people`} icon={<Building2 />} href="/platform/tenants" />
            <StatCard label="Active" value={num(o.active)} hint="Someone was in during the last 30 days" icon={<Sparkles />} href="/platform/tenants?status=active" />
            <StatCard label="Quiet or waiting" about="Quiet: nobody signed in during the last 30 days. Waiting: nobody has joined yet." value={num(o.quiet + o.waiting)} hint={`${num(o.quiet)} quiet · ${num(o.waiting)} not joined yet`} icon={<Moon />} href={`/platform/tenants?status=${o.quiet || !o.waiting ? 'quiet' : 'waiting'}`} />
            <StatCard label="Suspended" value={num(o.suspended)} hint="Locked out, nothing deleted" icon={<CirclePause />} href="/platform/tenants?status=suspended" />
          </StatStrip>
          <div className="grid items-start gap-4 xl:grid-cols-2">
            <ChartPanel title="New businesses" subtitle="Each month" table={{ headers: ['Month', 'New businesses'], rows: months.map((m) => [m.label, m.tenants]) }}>
              <CountBars data={months} dataKey="tenants" name="New businesses" label="label" />
            </ChartPanel>
            <Panel pad={false} title="Newest" action={<span className="text-sm"><TextLink href="/platform/tenants">See all</TextLink></span>}>
              <DataTable
                rows={o.newest}
                rowKey={(t) => t.id}
                rowHref={(t) => `/platform/tenants/${t.id}`}
                columns={[
                  { key: 'name', header: 'Business', cell: (t) => <span className="flex items-center gap-3"><TenantMark tenant={t} /><span><span className="font-medium">{t.name}</span><span className="block text-xs text-muted">Joined {ago(t.createdAt)}</span></span></span> },
                  { key: 'packs', header: 'Packs', cell: (t) => <PackDots packs={t.packs} /> },
                  { key: 'state', header: 'State', cell: (t) => <StateBadge state={t.state} /> },
                ]}
                empty={<EmptyState title="No businesses yet">Bring in the first one to start.</EmptyState>}
              />
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
