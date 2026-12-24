'use client';
import { useParams, useRouter } from 'next/navigation';
import { Invoice } from '@/components/billing/types';
import { InvoiceForm } from '@/components/platform/invoice-form';
import { CatalogError } from '@/components/platform/setup-fields';
import { useGet } from '@/components/platform/types';
import { PageNotFound } from '@/components/ui';

export default function EditInvoicePage() {
  const { id } = useParams<{ id: string }>();
  const key = useRouter().bfcacheId;
  const { data, error } = useGet<Invoice>(`/platform/billing/invoices/${id}`);
  if (!data) return <CatalogError error={error} />;
  return data.status === 'open' ? <InvoiceForm key={key} invoice={data} /> : <PageNotFound />;
}
