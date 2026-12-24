'use client';
import { useRouter } from 'next/navigation';
import { useStartAt } from '@/components/stock/pickers';
import { TransferForm } from '@/components/transfers/transfer-form';
import { useCanWriteTransfers } from '@/components/transfers/types';
import { PageNotFound } from '@/components/ui';

export default function NewTransferRoute() {
  const router = useRouter();
  const canWrite = useCanWriteTransfers();
  const from = useStartAt();
  if (!canWrite) return <PageNotFound />;
  return <TransferForm key={router.bfcacheId} from={from} onClose={() => router.replace('/transfers')} onSaved={(t) => router.replace(`/transfers/${t.id}`)} />;
}
