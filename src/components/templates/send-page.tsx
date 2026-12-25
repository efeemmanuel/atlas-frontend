/** Sending a message of your own: to whom, and when. */
'use client';
import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { ChoiceChips, Confirm, FormPage, FormSection, Input, Notice, Option, Panel, SearchSelect, Segmented, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { fromLocalInput, toLocalInput, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { MessagePreview } from './preview';
import { CantSend } from './ready';
import { Audience, AUDIENCES, FREE, Kind, SentDetail, Template, useTemplates } from './types';

export function SendPage({ id }: { id: string }) {
  const t = useTemplates();
  const router = useRouter();
  const { data: x, error } = useGet<Template>(`${t.api}/${id}`);
  const ready = useGet<Kind>(`${t.api}/kinds/${FREE}`).data?.ready;
  const [audience, setAudience] = useState<Audience>(t.atlas ? 'businesses' : 'customers');
  const [all, setAll] = useState<'all' | 'some'>('some');
  const [picked, setPicked] = useState<Option[]>([]);
  const [later, setLater] = useState<'now' | 'later'>('now');
  const [at, setAt] = useState('');
  const [sure, setSure] = useState(false);
  const { busy, error: failed, setError, run } = useSave();
  const reach = useGet<{ total: number }>(`${t.api}/audience?audience=${audience}&limit=1`);
  const n = all === 'all' ? (reach.data?.total ?? 0) : picked.length;
  const names = AUDIENCES[audience].toLowerCase();
  const time = later === 'later' && at ? fromLocalInput(at, t.timezone) : undefined;
  const back = `${t.home}/${FREE}?show=${id}`;

  const ask = () => {
    if (!n) return setError(all === 'all' ? `There are no ${names} with an email address.` : 'Choose who gets it.');
    if (later === 'later' && !at) return setError('Choose a day and a time.');
    setError('');
    setSure(true);
  };
  const send = () => run(async () => {
    const s = await api<SentDetail>(`${t.api}/${id}/send`, { method: 'POST', body: { audience, ...(all === 'some' && { ids: picked.map((p) => p.id) }), ...(time && { at: time }) } });
    router.replace(`${t.home}/sent/${s.id}`);
  }).then(() => setSure(false));

  if (error) return <Notice>{error}</Notice>;
  if (!x) return <Skeleton className="h-96 w-full" />;
  return (
    <>
      <FormPage back={{ href: back, label: x.name }} title={`Send ${x.name}`} onClose={() => router.replace(back)} onSubmit={ask} submitLabel={later === 'later' ? 'Plan it' : 'Send'} busy={busy} error={failed} dirty={!!picked.length} even
        summary={<Panel title="What they get"><MessagePreview channel="email" shown={x.preview} note="With made-up details. Each person gets their own name." /></Panel>}>
        <CantSend ready={ready} channel="email" />
        <FormSection title="Who gets it" hint={audience === 'customers' ? 'Only customers with an email address who agreed to get news. You note that on the customer.' : audience === 'businesses' ? 'It goes to the owner of each business.' : undefined}>
          {!t.atlas && <ChoiceChips label="Who gets it" value={audience} onChange={(v) => { setAudience(v as Audience); setPicked([]); }} items={[{ value: 'customers', label: 'Customers' }, { value: 'people', label: 'Colleagues' }]} />}
          <Segmented label="How many" value={all} onChange={(v) => { setError(''); setAll(v); }} items={[{ value: 'some', label: 'Choose' }, { value: 'all', label: `All ${names}${reach.data ? ` (${reach.data.total})` : ''}` }]} />
          {all === 'some' && (
            <>
              <SearchSelect key={audience} label={`Add ${names}`} placeholder="Search by name" value={null} url={(q) => `${t.api}/audience?audience=${audience}&q=${q}`} toOption={(r: { id: string; name: string; business: string }) => ({ id: r.id, label: r.business || r.name, note: r.business ? r.name : undefined })}
                onChange={(o) => { setError(''); if (o) setPicked((p) => (p.some((y) => y.id === o.id) || p.length >= 500 ? p : [...p, { id: o.id, label: o.label }])); }} />
              {!!picked.length && (
                <ul className="flex flex-wrap gap-2" aria-label="Chosen">
                  {picked.map((p) => (
                    <li key={p.id} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface-2 py-1 pl-3 pr-1 text-sm text-fg">
                      <span className="truncate">{p.label}</span>
                      <button type="button" aria-label={`Leave out ${p.label}`} onClick={() => setPicked((all) => all.filter((y) => y.id !== p.id))} className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-fg"><X className="h-3.5 w-3.5" /></button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </FormSection>
        <FormSection title="When">
          <Segmented label="When" value={later} onChange={setLater} items={[{ value: 'now', label: 'Now' }, { value: 'later', label: 'On a day' }]} />
          {later === 'later' && <div className="max-w-xs"><Input label="Day and time" type="datetime-local" value={at} min={toLocalInput(new Date().toISOString(), t.timezone)} onChange={(e) => { setError(''); setAt(e.target.value); }} help="You can cancel it until then." /></div>}
        </FormSection>
      </FormPage>
      <Confirm open={sure} onClose={() => setSure(false)} onConfirm={send} busy={busy} title={`Send to ${n} ${n === 1 ? { customers: 'customer', people: 'colleague', businesses: 'business' }[audience] : names}?`} confirmLabel={later === 'later' ? 'Plan it' : 'Send'}>
        {time ? `It goes out on ${when(time, t.timezone)}. You can cancel it until then.` : "It goes out at once and can't be taken back."}
      </Confirm>
    </>
  );
}
