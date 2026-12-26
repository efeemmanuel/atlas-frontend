'use client';
import { useRouter } from 'next/navigation';
import { NewClientPage } from '@/components/partners/partners-screen';

export default function NewClientRoute() {
  return <NewClientPage key={useRouter().bfcacheId} />;
}
