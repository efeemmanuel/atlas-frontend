'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useFromPlan } from '@/components/processes/from-plan';
import { blankLine } from '@/components/stock/incoming-lines';
import { useCanWriteReceipts, useStartAt } from '@/components/stock/pickers';
import { ReceiptForm } from '@/components/stock/receipt-form';
import { PageNotFound, Skeleton } from '@/components/ui';

function FreshForm() {
  const router = useRouter();
  const canWrite = useCanWriteReceipts();
  const location = useStartAt();
  const params = useSearchParams(); // the supplier, when started from their page
  const id = params.get('supplier');
  const supplier = id ? { id, label: params.get('supplierName') ?? 'Chosen supplier' } : null;
  const plan = useFromPlan('received');
  if (!canWrite) return <PageNotFound />;
  if (plan.waiting) return <Skeleton className="h-96 w-full" />;
  return <ReceiptForm location={location ?? plan.place} supplier={supplier} lines={plan.lines?.map((l) => ({ ...blankLine(), ...l }))} onClose={() => router.replace(plan.id ? `/plans/${plan.id}` : id ? `/suppliers/${id}` : '/goods-receipts')} onSaved={async (r) => { await plan.join('goods_receipt', r.id); router.replace(`/goods-receipts/${r.id}`); }} />;
}

/** A new visit starts afresh: what the plan still asks for may have changed since the last one. */
export default function NewReceiptRoute() {
  return <FreshForm key={useRouter().bfcacheId} />;
}
