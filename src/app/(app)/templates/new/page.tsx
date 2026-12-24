'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { EditorRoute } from '@/components/templates/editor-route';
import { FREE } from '@/components/templates/types';

export default function NewTemplateRoute() {
  const q = useSearchParams();
  const [kind, from] = [q.get('kind') ?? FREE, q.get('from')];
  return <EditorRoute key={`${useRouter().bfcacheId}${kind}${from}`} kind={kind} from={from} />;
}
