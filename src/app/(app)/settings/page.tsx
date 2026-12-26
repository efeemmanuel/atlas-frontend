/** Settings: the business's details, how deliveries are proved and paid, approvals, invoices and the plan. Looks are on Appearance. */
'use client';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Approvals } from '@/components/admin/approvals';
import { BusinessForm } from '@/components/admin/business-form';
import { DeliveryRules } from '@/components/admin/delivery-rules';
import { EveningSummary } from '@/components/admin/evening-summary';
import { InvoiceSettings } from '@/components/admin/invoice-settings';
import { PlanPanel } from '@/components/admin/plan-panel';
import { Organisation } from '@/components/admin/types';
import { Notice, PageHeader, Skeleton, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

const TABS = [{ value: 'business', label: 'Business' }, { value: 'deliveries', label: 'Deliveries' }, { value: 'approvals', label: 'Approvals' }, { value: 'invoices', label: 'Invoices' }, { value: 'plan', label: 'Plan' }] as const;
type Tab = (typeof TABS)[number]['value'];

export default function SettingsPage() {
  const s = useSession();
  // Notices link straight to a tab.
  const asked = useSearchParams().get('tab');
  const [picked, setTab] = useState<Tab>();
  const now = picked ?? TABS.find((t) => t.value === asked)?.value ?? 'business';
  const [org, setOrg] = useState<Organisation>();
  const [error, setError] = useState('');
  useEffect(() => {
    api('/settings/organisation').then(setOrg, (e) => setError(e.message));
  }, []);
  const readOnly = !s.can('settings.manage');

  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" subtitle="How Atlas works for everyone in your business" />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <div className="mb-4"><Tabs value={now} onChange={setTab} items={[...TABS]} /></div>
      {!org && !error && <Skeleton className="h-64 w-full" />}
      {org && (
        <>
          {/* Kept while on another tab, so typed changes aren't lost. */}
          <div hidden={now !== 'business'}><BusinessForm org={org} readOnly={readOnly} /><div className="mt-4"><EveningSummary org={org} readOnly={readOnly} /></div></div>
          <div hidden={now !== 'deliveries'}><DeliveryRules org={org} readOnly={readOnly} /></div>
          {now === 'approvals' && <Approvals org={org} onSaved={setOrg} readOnly={readOnly} />}
          {now === 'invoices' && <InvoiceSettings readOnly={readOnly} />}
          {now === 'plan' && <PlanPanel />}
        </>
      )}
    </div>
  );
}
