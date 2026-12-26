/** Settings: how Atlas works for the business (six topics), its details, invoices and the plan. Its logo and colour have their own right. */
'use client';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BusinessForm } from '@/components/admin/business-form';
import { InvoiceSettings } from '@/components/admin/invoice-settings';
import { PlanPanel } from '@/components/admin/plan-panel';
import { Organisation } from '@/components/admin/types';
import { Ways } from '@/components/admin/ways';
import { YourLook } from '@/components/admin/look';
import { Notice, PageHeader, Skeleton, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

const TABS = [{ value: 'ways', label: 'How you work' }, { value: 'business', label: 'Business' }, { value: 'look', label: 'Your look' }, { value: 'invoices', label: 'Invoices' }, { value: 'plan', label: 'Plan' }] as const;
type Tab = (typeof TABS)[number]['value'];

export default function SettingsPage() {
  const s = useSession();
  // Notices link straight to a tab.
  const asked = useSearchParams().get('tab');
  const [picked, setTab] = useState<Tab>();
  const sees = s.can('settings.view');
  const tabs = TABS.filter((t) => (t.value === 'look' ? s.can('appearance.manage') : sees));
  const now = picked ?? tabs.find((t) => t.value === asked)?.value ?? tabs[0]?.value;
  const [org, setOrg] = useState<Organisation>();
  const [error, setError] = useState('');
  useEffect(() => {
    if (sees) api('/settings/organisation').then(setOrg, (e) => setError(e.message));
  }, [sees]);
  const readOnly = !s.can('settings.manage');

  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" subtitle="How Atlas works for everyone in your business" />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <div className="mb-4"><Tabs value={now} onChange={setTab} items={tabs} /></div>
      {now === 'look' && <YourLook />}
      {!org && !error && now !== 'look' && <Skeleton className="h-64 w-full" />}
      {org && (
        <>
          {/* Kept while on another tab, so typed changes aren't lost. */}
          <div hidden={now !== 'business'}><BusinessForm org={org} readOnly={readOnly} /></div>
          <div hidden={now !== 'ways'}><Ways org={org} onSaved={setOrg} readOnly={readOnly} /></div>
          {now === 'invoices' && <InvoiceSettings readOnly={readOnly} />}
          {now === 'plan' && <PlanPanel />}
        </>
      )}
    </div>
  );
}
