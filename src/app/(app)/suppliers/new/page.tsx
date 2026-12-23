'use client';
import { useRouter } from 'next/navigation';
import { NewPartnerPage } from '@/components/partners/partners-screen';

export default function NewSupplierRoute() {
  return <NewPartnerPage key={useRouter().bfcacheId} kind="supplier" />;
}
