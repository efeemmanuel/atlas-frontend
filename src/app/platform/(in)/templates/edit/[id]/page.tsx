'use client';
import { useParams, useRouter } from 'next/navigation';
import { EditorRoute } from '@/components/templates/editor-route';

export default function Route() {
  const { id } = useParams<{ id: string }>();
  return <EditorRoute key={`${useRouter().bfcacheId}${id}`} id={id} />;
}
