'use client';
import { useRouter } from 'next/navigation';
import { SuggestPage } from '@/components/routes/suggest-page';

export default function SuggestRoute() {
  const { bfcacheId } = useRouter();
  return <SuggestPage key={bfcacheId} />;
}
