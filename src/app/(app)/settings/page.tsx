/** Settings: the business's details, its plan and features (set by Atlas), how deliveries are proved, and which steps two people check. Looks are on Appearance. */
'use client';
import { useEffect, useState } from 'react';
import { BusinessForm } from '@/components/admin/business-form';
import { DeliveryRules } from '@/components/admin/delivery-rules';
import { HandoverChecks } from '@/components/admin/handover-checks';
import { Modules } from '@/components/admin/modules';
import { Organisation } from '@/components/admin/types';
import { Notice, PageHeader, Skeleton, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

export default function SettingsPage() {
  const s = useSession();
  const [tab, setTab] = useState<'business' | 'modules' | 'deliveries' | 'checks'>('business');
  const [org, setOrg] = useState<Organisation>();
  const [error, setError] = useState('');
  useEffect(() => {
    api('/settings/organisation').then(setOrg, (e) => setError(e.message));
  }, []);
  const readOnly = !s.can('settings.manage');
  const deliveries = s.moduleOn('shipments');
  const checks = s.moduleOn('inventory');
  const now = (tab === 'deliveries' && !deliveries) || (tab === 'checks' && !checks) ? 'modules' : tab;

  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" subtitle="How Atlas works for everyone in your business" />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <div className="mb-4"><Tabs value={now} onChange={setTab} items={[{ value: 'business', label: 'Business' }, { value: 'modules', label: 'Plan & features' }, ...(deliveries ? [{ value: 'deliveries' as const, label: 'Deliveries' }] : []), ...(checks ? [{ value: 'checks' as const, label: 'Checks' }] : [])]} /></div>
      {!org && !error && <Skeleton className="h-64 w-full" />}
      {org && (
        <>
          {/* Kept while on another tab, so typed changes aren't lost. */}
          <div hidden={now !== 'business'}><BusinessForm org={org} readOnly={readOnly} /></div>
          {deliveries && <div hidden={now !== 'deliveries'}><DeliveryRules org={org} readOnly={readOnly} /></div>}
          {now === 'checks' && <HandoverChecks readOnly={readOnly} />}
          {now === 'modules' && <Modules />}
        </>
      )}
    </div>
  );
}
