'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { InvoiceForm } from '@/components/invoices/invoice-form';
import { useInvoiceRights } from '@/components/invoices/types';
import { PageNotFound } from '@/components/ui';

export default function NewInvoiceRoute() {
  const router = useRouter();
  const order = useSearchParams().get('order') ?? undefined;
  const may = useInvoiceRights();
  if (!(order ? may.make : may.alone)) return <PageNotFound />;
  return <InvoiceForm key={`${router.bfcacheId}${order}`} orderId={order} onClose={() => router.replace(order ? `/orders/${order}` : '/invoices')} onSaved={(i) => router.replace(`/invoices/${i.id}`)} />;
}
