/** One business: how it is doing, what it has, its people, and what platform admins did there. */
'use client';
import { LogIn, SlidersHorizontal } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, Confirm, FormDialog, Notice, RecordPage, Tabs, Textarea, useToast, useUrlFilters } from '@/components/ui';
import { api } from '@/lib/api';
import { PeriodPicker, periodFor } from '@/components/period';
import { ago, day } from '@/lib/format';
import { useSave } from '@/lib/records';
import { ActivityList } from './activity-list';
import { enterBusiness } from './inside-bar';
import { usePlatform } from './session';
import { PackRequests } from './pack-requests';
import { StateBadge, TenantMark } from './tenant-bits';
import { TenantBilling } from './tenant-billing';
import { TenantOverview, TenantRoom, TenantSide } from './tenant-overview';
import { TenantPeople } from './tenant-people';
import { Insights, TenantDetail, useGet } from './types';

const BACK = { href: '/platform/tenants', label: 'Businesses' };
type Tab = 'overview' | 'people' | 'billing' | 'activity';

export function TenantPage({ id }: { id: string }) {
  const router = useRouter();
  const { can } = usePlatform();
  const toast = useToast();
  const { data: t, error, loading, reload, set } = useGet<TenantDetail>(`/platform/tenants/${id}`);
  const F = useUrlFilters({ tab: 'overview' });
  const tab = (F.values.tab === 'billing' && !can('billing.view') ? 'overview' : F.values.tab) as Tab;
  const setTab = (t: Tab) => F.set({ tab: t });
  const analytics = can('businesses.analytics');
  const [period, setPeriod] = useState(() => periodFor('30'));
  const insights = useGet<Insights>(analytics ? `/platform/tenants/${id}/insights?from=${period.from}&to=${period.to}` : null);
  // The last figures stay while the next period loads.
  const [shown, setShown] = useState<Insights>();
  if (insights.data && insights.data !== shown) setShown(insights.data);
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

  return (
    <>
      <RecordPage
        back={BACK}
        title={t?.name ?? 'Business'}
        badge={t && <>{t.logoUrl && <TenantMark tenant={t} />}<StateBadge state={t.state} /></>}
        subtitle={t && [`Joined ${day(t.createdAt.slice(0, 10))}`, new Intl.DisplayNames('en', { type: 'region' }).of(t.country), t.lastActive ? `last active ${ago(t.lastActive)}` : 'nobody has signed in yet'].join(' · ')}
        side={t && tab === 'overview' && <TenantSide tenant={t} onTab={setTab} />}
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
            <PackRequests tenantId={id} onDone={reload} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Tabs value={tab} onChange={setTab} items={[{ value: 'overview', label: 'Overview' }, { value: 'people', label: 'People', count: t.people }, ...(can('billing.view') ? [{ value: 'billing' as const, label: 'Billing' }] : []), ...(can('activity.view') ? [{ value: 'activity' as const, label: 'Platform activity' }] : [])]} />
              {tab === 'overview' && analytics && <PeriodPicker value={period} onChange={setPeriod} />}
            </div>
            {tab === 'overview' && !analytics && <TenantRoom tenant={t} />}
            {tab === 'overview' && analytics && (insights.error ? <Notice>{insights.error}</Notice> : <TenantOverview tenant={t} insights={shown} busy={insights.loading} />)}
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
