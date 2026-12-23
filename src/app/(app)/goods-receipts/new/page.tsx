'use client';
import { useRouter } from 'next/navigation';
import { useCanWriteReceipts, useStartAt } from '@/components/stock/pickers';
import { ReceiptForm } from '@/components/stock/receipt-form';
import { PageNotFound } from '@/components/ui';

export default function NewReceiptRoute() {
  const router = useRouter();
  const canWrite = useCanWriteReceipts();
  const location = useStartAt();
  if (!canWrite) return <PageNotFound />;
  return <ReceiptForm key={router.bfcacheId} location={location} onClose={() => router.replace('/goods-receipts')} onSaved={(r) => router.replace(`/goods-receipts/${r.id}`)} />;
}
