/** Loads what the editor needs: the message, and the template it changes or starts from. */
'use client';
import { useGet } from '@/components/platform/types';
import { Notice, Skeleton } from '@/components/ui';
import { TemplateEditor } from './editor';
import { Kind, Template, useTemplates } from './types';

export function EditorRoute({ kind, from, id }: { kind?: string; from?: string | null; id?: string }) {
  const t = useTemplates();
  const old = useGet<Template>(id || from ? `${t.api}/${id ?? from}` : null);
  const key = kind ?? old.data?.kind;
  const k = useGet<Kind>(key ? `${t.api}/kinds/${key}` : null);
  const error = old.error || k.error;
  if (error) return <Notice>{error}</Notice>;
  if (!k.data || ((id || from) && !old.data)) return <Skeleton className="h-96 w-full" />;
  return <TemplateEditor kind={k.data} from={old.data ?? null} id={id} />;
}
