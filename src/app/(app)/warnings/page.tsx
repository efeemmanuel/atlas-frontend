'use client';
import { useRouter } from 'next/navigation';
import { WarningsPage } from '@/components/assistant/warnings-page';

export default function WarningsRoute() {
  const { bfcacheId } = useRouter();
  return <WarningsPage key={bfcacheId} />;
}
