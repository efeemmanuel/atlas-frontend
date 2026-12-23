'use client';
import { useParams, useRouter } from 'next/navigation';
import { ReceiptDetail } from '@/components/stock/receipt-detail';

export default function ReceiptDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return <ReceiptDetail key={useRouter().bfcacheId} id={id} />;
}
