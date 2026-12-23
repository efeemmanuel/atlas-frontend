'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCanWriteReceipts, useStartAt } from '@/components/stock/pickers';
import { ReceiptForm } from '@/components/stock/receipt-form';
import { PageNotFound } from '@/components/ui';

export default function NewReceiptRoute() {
  const router = useRouter();
  const canWrite = useCanWriteReceipts();
  const location = useStartAt();
  const params = useSearchParams(); // the supplier, when started from their page
  const id = params.get('supplier');
  const supplier = id ? { id, label: params.get('supplierName') ?? 'Chosen supplier' } : null;
  if (!canWrite) return <PageNotFound />;
  return <ReceiptForm key={router.bfcacheId} location={location} supplier={supplier} onClose={() => router.replace(id ? `/suppliers/${id}` : '/goods-receipts')} onSaved={(r) => router.replace(`/goods-receipts/${r.id}`)} />;
}
