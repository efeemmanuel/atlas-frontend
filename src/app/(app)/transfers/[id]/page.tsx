'use client';
import { useParams, useRouter } from 'next/navigation';
import { TransferDetail } from '@/components/transfers/transfer-detail';

export default function TransferDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return <TransferDetail key={useRouter().bfcacheId} id={id} />;
}
