'use client';
import { useParams, useRouter } from 'next/navigation';
import { SendPage } from '@/components/templates/send-page';

export default function Route() {
  const { id } = useParams<{ id: string }>();
  return <SendPage key={`${useRouter().bfcacheId}${id}`} id={id} />;
}
