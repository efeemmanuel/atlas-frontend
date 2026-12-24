'use client';
import { useParams, useRouter } from 'next/navigation';
import { PartnerPage } from '@/components/partners/partners-screen';

export default function PartnerPageRoute() {
  const { id } = useParams<{ id: string }>();
  return <PartnerPage key={useRouter().bfcacheId} kind="customer" id={id} />;
}
