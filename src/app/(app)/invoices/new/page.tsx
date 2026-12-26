'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { InvoiceForm } from '@/components/invoices/invoice-form';
import { useInvoiceRights } from '@/components/invoices/types';
import { PageNotFound } from '@/components/ui';

/** ?shipment= or ?customer= (with &branch=): what the invoice starts from. */
export default function NewInvoiceRoute() {
  const router = useRouter();
  const q = useSearchParams();
  const [shipment, customer, branch] = ['shipment', 'customer', 'branch'].map((k) => q.get(k) ?? undefined);
  const may = useInvoiceRights();
  if (!may.make) return <PageNotFound />;
  const back = shipment ? `/shipments/${shipment}` : customer ? `/customers/${customer}` : '/invoices';
  return <InvoiceForm key={`${router.bfcacheId}${q}`} from={{ shipment, customer, branch }} onClose={() => router.replace(back)} onSaved={(i) => router.replace(`/invoices/${i.id}`)} />;
}
