/** The Billing tab of one business: how it is billed, what comes next, and its invoices. */
'use client';
import { useRouter } from 'next/navigation';
import { Lines } from '@/components/billing/invoice-paper';
import { InvoiceTable } from '@/components/billing/invoice-table';
import { AccountDetail, owingText } from '@/components/billing/types';
import { Button, Fact, Facts, Notice, Panel } from '@/components/ui';
import { day } from '@/lib/format';
import { usePlatform } from './session';
import { CatalogError } from './setup-fields';
import { priceOf, useGet } from './types';

export function TenantBilling({ id }: { id: string }) {
  const router = useRouter();
  const may = usePlatform().can('billing.manage');
  const { data: a, error } = useGet<AccountDetail>(`/platform/billing/accounts/${id}`);
  if (!a) return <CatalogError error={error} />;
  const go = () => router.push(`/platform/tenants/${id}/billing`);
  return (
    <>
      {!a.nextInvoiceOn && a.next.total > 0 && (
        <Notice tone="warn" title="Not billed yet">
          <p>It has a price, but no invoices are made for it.</p>
          {may && <div className="mt-3"><Button size="sm" onClick={go}>Start billing</Button></div>}
        </Notice>
      )}
      <Panel title="How it is billed" action={may && <div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={() => router.push(`/platform/billing/new?tenantId=${id}`)}>New invoice</Button><Button size="sm" variant="secondary" onClick={go}>Change</Button></div>}>
        <Facts>
          <Fact label="Plan">{a.plan ? `${a.plan}${priceOf(a) && `, ${priceOf(a)}`}` : 'No plan'}</Fact>
          <Fact label="Owes">{a.owing.length ? owingText(a.owing) : 'Nothing'}</Fact>
          <Fact label="Next invoice">{a.nextInvoiceOn ? day(a.nextInvoiceOn) : 'None planned'}</Fact>
          <Fact label="Bills go to">{a.email ?? a.ownerEmail}</Fact>
          <Fact label="If it doesn't pay">{a.neverSuspend && 'Never suspended by itself'}</Fact>
        </Facts>
        {a.nextInvoiceOn && a.next.total > 0 && <div className="mt-5 border-t border-line pt-1"><Lines {...a.next} /></div>}
      </Panel>
      <InvoiceTable side="atlas" tenantId={id} title="Invoices" />
    </>
  );
}
