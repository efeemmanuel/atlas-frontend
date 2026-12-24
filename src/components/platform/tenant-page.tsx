/** One business: how it is doing, what it has, its people, and what platform admins did there. */
'use client';
import { LogIn, SlidersHorizontal } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Badge, Button, Confirm, Fact, Facts, FormDialog, Notice, Panel, RecordPage, StatCard, StatStrip, Tabs, Textarea, TextLink, useToast, useUrlFilters } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, num, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { ActivityList } from './activity-list';
import { enterBusiness } from './inside-bar';
import { usePlatform } from './session';
import { PackDots, StateBadge } from './tenant-bits';
import { TenantBilling } from './tenant-billing';
import { TenantPeople } from './tenant-people';
import { priceOf, TenantDetail, useGet } from './types';

const BACK = { href: '/platform/tenants', label: 'Businesses' };
type Tab = 'about' | 'people' | 'billing' | 'activity';

export function TenantPage({ id }: { id: string }) {
  const router = useRouter();
  const { can } = usePlatform();
  const toast = useToast();
  const { data: t, error, loading, reload, set } = useGet<TenantDetail>(`/platform/tenants/${id}`);
  const F = useUrlFilters({ tab: 'about' });
  const tab = (F.values.tab === 'billing' && !can('billing.view') ? 'about' : F.values.tab) as Tab;
  const setTab = (t: Tab) => F.set({ tab: t });
  const [asking, setAsking] = useState<'suspend' | 'reactivate' | null>(null);
  const [reason, setReason] = useState('');
  const [entering, setEntering] = useState(false);
  const save = useSave();
  const change = (action: 'suspend' | 'reactivate') =>
    save.run(async () => {
      set(await api(`/platform/tenants/${id}/${action}`, { method: 'POST', ...(action === 'suspend' && { body: { reason } }) }));
      toast(action === 'suspend' ? `${t!.name} is suspended.` : `${t!.name} is back.`);
      setAsking(null);
      setReason('');
    });
  const enter = () => {
    setEntering(true);
    enterBusiness(id).catch((e) => {
      toast(e.message, 'bad');
      setEntering(false);
    });
  };
  const ask = (a: 'suspend' | 'reactivate') => {
    save.setError('');
    setAsking(a);
  };
  const of = (n: number, max: number | null) => (max === null ? 'No limit' : `Of ${num(max)}`);
  const full = (n: number, max: number | null) => (max !== null && n >= max ? ('warn' as const) : undefined);

  return (
    <>
      <RecordPage
        back={BACK}
        title={t?.name ?? 'Business'}
        badge={t && <StateBadge state={t.state} />}
        subtitle={t && `Joined ${when(t.createdAt)}`}
        error={error}
        loading={loading}
        actions={t && (
          <>
            {can('businesses.suspend') && (t.state === 'suspended' ? <Button variant="secondary" onClick={() => ask('reactivate')}>Reactivate</Button> : <Button variant="ghost" onClick={() => ask('suspend')}>Suspend</Button>)}
            {can('businesses.setup') && <Button variant="secondary" icon={<SlidersHorizontal className="h-4 w-4" />} onClick={() => router.push(`/platform/tenants/${id}/setup`)}>Packs & plan</Button>}
            {can('businesses.enter') && <Button icon={<LogIn className="h-4 w-4" />} busy={entering} onClick={enter}>Go in</Button>}
          </>
        )}
      >
        {t && (
          <>
            {t.state === 'suspended' && <Notice tone="warn" title={`Suspended${t.suspendedAt ? ` ${ago(t.suspendedAt)}` : ''}`}>{t.suspendedReason && <p>“{t.suspendedReason}”</p>}<p>Nobody there can sign in.{can('businesses.enter') && ' You can still go in.'}</p></Notice>}
            <Tabs value={tab} onChange={setTab} items={[{ value: 'about', label: 'About' }, { value: 'people', label: 'People', count: t.people }, ...(can('billing.view') ? [{ value: 'billing' as const, label: 'Billing' }] : []), ...(can('activity.view') ? [{ value: 'activity' as const, label: 'Platform activity' }] : [])]} />
            {tab === 'about' && (
              <>
                <StatStrip>
                  <StatCard label="People" value={num(t.use.users)} hint={of(t.use.users, t.use.maxUsers)} tone={full(t.use.users, t.use.maxUsers)} />
                  <StatCard label="Branches" value={num(t.use.branches)} hint={of(t.use.branches, t.use.maxBranches)} tone={full(t.use.branches, t.use.maxBranches)} />
                  <StatCard label="Orders" value={num(t.month.orders)} hint="This month" />
                  <StatCard label="Shipments" value={num(t.month.shipments)} hint="This month" />
                </StatStrip>
                <Panel title="About">
                  <Facts>
                    <Fact label="Owner">{t.owner?.fullName ?? (t.people ? null : 'Not joined yet')}</Fact>
                    <Fact label="Owner's email">{t.owner && <TextLink href={`mailto:${t.owner.email}`}>{t.owner.email}</TextLink>}</Fact>
                    <Fact label="Owner's phone">{t.owner?.phone && <TextLink href={`tel:${t.owner.phone}`}>{t.owner.phone}</TextLink>}</Fact>
                    <Fact label="Country">{new Intl.DisplayNames('en', { type: 'region' }).of(t.country)}</Fact>
                    {can('support.view') && <Fact label="Support"><TextLink href={`/platform/support?tenantId=${id}`}>See its requests</TextLink></Fact>}
                    <Fact label="Last active">{t.lastActive ? ago(t.lastActive) : 'Never'}</Fact>
                  </Facts>
                </Panel>
                <Panel title="What it has">
                  <Facts>
                    <Fact label="Sector packs"><PackDots packs={t.packs} /></Fact>
                    <Fact label="Plan">{t.plan ? `${t.plan}${priceOf(t) && `, ${priceOf(t)}`}` : 'No plan'}</Fact>
                  </Facts>
                  <ul aria-label="Features" className="mt-5 flex flex-wrap gap-1.5">
                    {t.features.filter((f) => f.on).map((f) => <li key={f.key}><Badge dot={false}>{f.name}</Badge></li>)}
                  </ul>
                </Panel>
              </>
            )}
            {tab === 'people' && <TenantPeople tenant={t} onChanged={reload} />}
            {tab === 'billing' && <TenantBilling id={id} />}
            {tab === 'activity' && <ActivityList tenantId={id} />}
          </>
        )}
      </RecordPage>
      {asking === 'suspend' && (
        <FormDialog title={`Suspend ${t?.name}?`} onClose={() => setAsking(null)} onSubmit={() => change('suspend')} submitLabel="Suspend" danger busy={save.busy} error={save.error}>
          <p className="text-sm text-muted">Everyone there is locked out at once. Nothing is deleted, and you can bring them back any time.</p>
          <Textarea label="Why?" required minLength={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} help="Only platform admins see this." />
        </FormDialog>
      )}
      <Confirm open={asking === 'reactivate'} onClose={() => setAsking(null)} onConfirm={() => change('reactivate')} title={`Bring ${t?.name} back?`} confirmLabel="Reactivate" busy={save.busy}>
        <p>Its people can sign in again, and everything is as they left it.</p>
        {save.error && <div className="mt-3"><Notice>{save.error}</Notice></div>}
      </Confirm>
    </>
  );
}
