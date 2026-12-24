'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { InvoiceForm } from '@/components/platform/invoice-form';
import { CatalogError } from '@/components/platform/setup-fields';
import { AccountDetail } from '@/components/billing/types';
import { useGet } from '@/components/platform/types';

export default function NewInvoicePage() {
  const key = useRouter().bfcacheId;
  const tenantId = useSearchParams().get('tenantId');
  return tenantId ? <For key={key} tenantId={tenantId} /> : <InvoiceForm key={key} />;
}

function For({ tenantId }: { tenantId: string }) {
  const { data, error } = useGet<AccountDetail>(`/platform/billing/accounts/${tenantId}`);
  return data ? <InvoiceForm account={data} /> : <CatalogError error={error} />;
}
