'use client';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { ConsentText } from '@/components/consent/consent-box';
import { ConsentKind } from '@/components/consent/types';
import { useGet } from '@/components/platform/types';
import { Checkbox, Confirm, FormPage, FormSection, Input, Notice, PageNotFound, Panel, Skeleton, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useForm, useSave } from '@/lib/records';

const BACK = { href: '/platform/consent', label: 'Consent' };

export default function WriteConsentPage() {
  const { kind } = useParams<{ kind: string }>();
  const key = useRouter().bfcacheId;
  const { data, error } = useGet<ConsentKind[]>('/platform/consent');
  if (error) return <Notice>{error}</Notice>;
  if (!data) return <Skeleton className="h-96 w-full" />;
  const k = data.find((x) => x.kind === kind);
  return k ? <Write key={key} k={k} /> : <PageNotFound />;
}

function Write({ k }: { k: ConsentKind }) {
  const router = useRouter();
  const toast = useToast();
  const now = k.versions[0];
  const { f, bind, dirty } = useForm({ title: now?.title ?? k.start.title, body: now?.body ?? k.start.body, note: '' });
  const [checked, setChecked] = useState(false);
  const [sure, setSure] = useState(false);
  const { busy, error, setError, run } = useSave();
  const ask = () => {
    if (now && f.title === now.title && f.body === now.body) return setError('Nothing has changed yet.');
    setError('');
    setSure(true);
  };
  const save = () => run(async () => {
    await api(`/platform/consent/${k.kind}`, { method: 'POST', body: { ...f, after: now?.version ?? 0 } });
    toast(`${k.name}: the new words are in use.`);
    router.replace(BACK.href);
  }).then(() => setSure(false));
  return (
    <>
      <FormPage back={BACK} title={now ? `${k.name}: new version` : k.name} onClose={() => router.replace(BACK.href)} onSubmit={ask} submitLabel="Put in use" busy={busy} error={error} dirty={dirty} even
        summary={<Panel title={f.title || 'Heading'}><ConsentText words={{ ...f, kind: k.kind, version: 0 }} /></Panel>}>
        <FormSection title="What people read" hint={k.when}>
          <Input label="Heading" required minLength={2} maxLength={150} {...bind('title')} />
          <Textarea label="Words" required rows={18} minLength={20} maxLength={40000} help="Plain words. Leave an empty line between parts." {...bind('body')} />
          {now && <Input label="What is new" maxLength={300} help="One line for people who agreed before. They see it first." {...bind('note')} />}
        </FormSection>
        {k.kind === 'terms' && <Checkbox required label="Somebody who knows the law has read these words" help="Nigeria has a data protection law. The words Atlas starts with are plain, not legal advice." checked={checked} onChange={(e) => setChecked(e.target.checked)} />}
      </FormPage>
      <Confirm open={sure} title="Put these words in use?" confirmLabel="Put in use" busy={busy} onClose={() => setSure(false)} onConfirm={save}>
        {now ? 'Everybody is asked again, also those who agreed before. The old version is kept.' : 'From now on people read this and tick a box before they go on.'}
      </Confirm>
    </>
  );
}
