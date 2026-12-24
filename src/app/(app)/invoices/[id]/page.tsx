'use client';
import { useParams, useRouter } from 'next/navigation';
import { InvoiceDetail } from '@/components/invoices/invoice-detail';

export default function InvoiceRoute() {
  const { id } = useParams<{ id: string }>();
  return <InvoiceDetail key={`${useRouter().bfcacheId}${id}`} id={id} />;
}
