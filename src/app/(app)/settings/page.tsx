/** Settings: the business's details, its plan and features (set by Atlas), how deliveries are proved. Looks are on Appearance. */
'use client';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Approvals } from '@/components/admin/approvals';
import { BusinessForm } from '@/components/admin/business-form';
import { DeliveryRules } from '@/components/admin/delivery-rules';
import { TheftProtection } from '@/components/admin/theft-protection';
import { Modules } from '@/components/admin/modules';
import { InvoiceSettings } from '@/components/admin/invoice-settings';
import { EveningSummary, TripRulesForm } from '@/components/admin/trip-rules';
import { Organisation } from '@/components/admin/types';
import { Notice, PageHeader, Skeleton, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

const TABS = ['business', 'modules', 'deliveries', 'trips', 'protection', 'invoices'] as const;
type Tab = (typeof TABS)[number];

export default function SettingsPage() {
  const s = useSession();
  // Notices link straight to a tab.
  const asked = useSearchParams().get('tab');
  const [picked, setTab] = useState<Tab>();
  const tab = picked ?? TABS.find((t) => t === asked) ?? 'business';
  const [org, setOrg] = useState<Organisation>();
  const [error, setError] = useState('');
  useEffect(() => {
    api('/settings/organisation').then(setOrg, (e) => setError(e.message));
  }, []);
  const readOnly = !s.can('settings.manage');
  const deliveries = s.moduleOn('shipments');
  const protection = deliveries || s.moduleOn('orders');
  const invoices = s.moduleOn('invoices');
  const now = (['deliveries', 'trips'].includes(tab) && !deliveries) || (tab === 'invoices' && !invoices) ? 'modules' : tab;

  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" subtitle="How Atlas works for everyone in your business" />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      <div className="mb-4"><Tabs value={now} onChange={setTab} items={[{ value: 'business', label: 'Business' }, { value: 'modules', label: 'Plan & features' }, ...(deliveries ? [{ value: 'deliveries' as const, label: 'Deliveries' }, { value: 'trips' as const, label: 'Trips' }] : []), { value: 'protection' as const, label: 'Approvals' }, ...(invoices ? [{ value: 'invoices' as const, label: 'Invoices' }] : [])]} /></div>
      {!org && !error && <Skeleton className="h-64 w-full" />}
      {org && (
        <>
          {/* Kept while on another tab, so typed changes aren't lost. */}
          <div hidden={now !== 'business'}><BusinessForm org={org} readOnly={readOnly} /><div className="mt-4"><EveningSummary org={org} readOnly={readOnly} /></div></div>
          {deliveries && <div hidden={now !== 'deliveries'}><DeliveryRules org={org} readOnly={readOnly} /></div>}
          {deliveries && <div hidden={now !== 'trips'}><TripRulesForm org={org} readOnly={readOnly} /></div>}
          {now === 'protection' && <div className="space-y-4"><Approvals org={org} onSaved={setOrg} readOnly={readOnly} />{protection && <TheftProtection org={org} onSaved={setOrg} readOnly={readOnly} />}</div>}
          {now === 'invoices' && <InvoiceSettings readOnly={readOnly} />}
          {now === 'modules' && <Modules />}
        </>
      )}
    </div>
  );
}
