'use client';
import { useRouter } from 'next/navigation';
import { NewPartnerPage } from '@/components/partners/partners-screen';

export default function NewCustomerRoute() {
  return <NewPartnerPage key={useRouter().bfcacheId} kind="customer" />;
}
