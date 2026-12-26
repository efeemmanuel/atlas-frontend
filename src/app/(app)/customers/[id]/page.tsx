'use client';
import { useParams, useRouter } from 'next/navigation';
import { ClientPage } from '@/components/partners/partners-screen';

export default function ClientRoute() {
  const { id } = useParams<{ id: string }>();
  return <ClientPage key={useRouter().bfcacheId} id={id} />;
}
