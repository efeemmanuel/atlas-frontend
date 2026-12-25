'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { InvoiceForm } from '@/components/invoices/invoice-form';
import { useInvoiceRights } from '@/components/invoices/types';
import { PageNotFound } from '@/components/ui';

/** ?order=, ?shipment=, or ?customer= (with &branch=): what the invoice starts from. */
export default function NewInvoiceRoute() {
  const router = useRouter();
  const q = useSearchParams();
  const [order, shipment, customer, branch] = ['order', 'shipment', 'customer', 'branch'].map((k) => q.get(k) ?? undefined);
  const may = useInvoiceRights();
  if (!(order || shipment ? may.make : may.alone)) return <PageNotFound />;
  const back = order ? `/orders/${order}` : shipment ? `/shipments/${shipment}` : customer ? `/customers/${customer}` : '/invoices';
  return <InvoiceForm key={`${router.bfcacheId}${q}`} from={{ order, shipment, customer, branch }} onClose={() => router.replace(back)} onSaved={(i) => router.replace(`/invoices/${i.id}`)} />;
}
