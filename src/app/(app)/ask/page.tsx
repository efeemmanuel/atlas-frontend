'use client';
import { useRouter } from 'next/navigation';
import { AskPage } from '@/components/assistant/ask-page';

export default function AskRoute() {
  const { bfcacheId } = useRouter();
  return <AskPage key={bfcacheId} />;
}
