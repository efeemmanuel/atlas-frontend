'use client';
import { useParams, useRouter } from 'next/navigation';
import { KindPage } from '@/components/templates/kind-page';

export default function KindRoute() {
  const { kind } = useParams<{ kind: string }>();
  return <KindPage key={`${useRouter().bfcacheId}${kind}`} kind={kind} />;
}
