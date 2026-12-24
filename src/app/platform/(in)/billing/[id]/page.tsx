'use client';
import { useParams, useRouter } from 'next/navigation';
import { PlatformInvoice } from '@/components/platform/invoice';

export default function InvoicePage() {
  const { id } = useParams<{ id: string }>();
  return <PlatformInvoice key={useRouter().bfcacheId} id={id} />;
}
