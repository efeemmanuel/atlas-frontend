'use client';
import { useParams, useRouter } from 'next/navigation';
import { SentPage } from '@/components/templates/sent-page';

export default function Route() {
  const { id } = useParams<{ id: string }>();
  return <SentPage key={`${useRouter().bfcacheId}${id}`} id={id} />;
}
