/** Writing a template: from blocks, or in HTML by hand, with the message beside it as it will arrive. */
'use client';
import { Send } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ChangeEvent, useState } from 'react';
import { Button, Confirm, FormPage, FormSection, Input, Notice, Panel, Segmented, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { DEFAULT_BRAND } from '@/lib/appearance';

/** The brand colour on screen now (the business's own, or Atlas's), for a colour picker to start from. */
const brandNow = () => (typeof document === 'undefined' ? '' : getComputedStyle(document.documentElement).getPropertyValue('--brand').trim());
import { useSave, useWorkedOut } from '@/lib/records';
import { BlockEditor, DesignLook } from './blocks';
import { FieldText } from './field-text';
import { MessagePreview } from './preview';
import { CantSend, SwitchedOff } from './ready';
import { Block, Design, FREE, Kind, Preview, Template, useTemplates } from './types';

const BLANK: Design = { page: '#f2f4f7', card: '#ffffff', ink: '#101828', accent: null, font: 'Arial', blocks: [{ type: 'logo' }, { type: 'text', text: 'Write here.' }] };
/** Leaves empty choices out: the API takes a missing one, not a blank one. */
const tidy = (d: Design): Design => ({ ...d, blocks: d.blocks.map((b) => Object.fromEntries(Object.entries(b).filter(([k, v]) => v !== undefined && !(k === 'link' && b.type === 'picture' && v === ''))) as unknown as Block) });

export function TemplateEditor({ kind: k, from, id }: { kind: Kind; /** The template it starts from. */ from: Template | null; /** Changing this one; without it, a new one. */ id?: string }) {
  const t = useTemplates();
  const router = useRouter();
  const toast = useToast();
  const sms = k.channel === 'sms';
  const start = from ?? { ...k.start, name: '' };
  const [first] = useState(() => ({ name: from ? (id ? from.name : `${from.name} (copy)`) : '', subject: start.subject, mode: (sms || !start.design ? 'html' : 'blocks') as 'html' | 'blocks', design: start.design, body: start.body }));
  const [f, setF] = useState(first);
  // A first template of one's own is made to be used.
  const canUse = k.key !== FREE && !from?.inUse;
  const [use, setUse] = useState(!id && !k.templates.some((x) => x.inUse));
  const [back, setBack] = useState(false);
  const { busy, error, setError, run } = useSave();
  // What was wrong when saving may be put right by now.
  const set = (c: Partial<typeof f>) => { setError(''); setF((v) => ({ ...v, ...c })); };
  const trial = useSave();
  const words = { kind: k.key, ...(!sms && { subject: f.subject }), ...(f.mode === 'blocks' && f.design ? { design: tidy(f.design) } : { body: f.body }) };
  const look = useWorkedOut<Preview>(`${t.api}/preview`, words);
  const home = `${t.home}/${k.key}`;
  const dirty = JSON.stringify(f) !== JSON.stringify(first);

  const save = () => run(async () => {
    const saved = await api<Template>(id ? `${t.api}/${id}` : t.api, { method: id ? 'PUT' : 'POST', body: { ...words, name: f.name } });
    if (canUse && use) await api(`${t.api}/${saved.id}/use`, { method: 'POST' });
    toast(canUse && use ? 'Saved. This is what goes out from now on.' : 'Template saved');
    router.replace(`${home}?show=${saved.id}`);
  });
  const test = () => trial.run(async () => void toast((await api<{ message: string }>(`${t.api}/test`, { method: 'POST', body: words })).message));

  const mode = (to: 'html' | 'blocks') => {
    if (to === f.mode) return;
    // Blocks become HTML by themselves; HTML can't become blocks again.
    if (to === 'html') set({ mode: 'html', body: look.data?.body ?? f.body });
    else if (f.design) setBack(true);
    else { set({ mode: 'blocks', design: k.start.design ?? BLANK }); }
  };
  async function file(e: ChangeEvent<HTMLInputElement>) {
    const x = e.target.files?.[0];
    e.target.value = '';
    if (x) set({ body: await x.text() });
  }

  const problems = look.data?.problems ?? [];
  return (
    <FormPage
      back={{ href: home, label: k.name }}
      title={id ? `Change ${from!.name}` : `New template: ${k.name.toLowerCase()}`}
      onClose={() => router.replace(home)}
      onSubmit={save}
      submitLabel="Save template"
      busy={busy}
      error={error || look.error}
      dirty={dirty}
      even
      actions={!sms && <Button variant="secondary" icon={<Send className="h-4 w-4" />} busy={trial.busy} onClick={test} title="With made-up details, to your own email address">Send me a test</Button>}
      summary={
        <Panel title="How it looks" action={look.busy ? <span className="text-xs text-muted">Updating…</span> : undefined}>
          <div className="space-y-4">
            {trial.error && <Notice>{trial.error}</Notice>}
            {!!problems.length && <Notice tone="warn" title="Before you can save">{problems.map((p) => <p key={p}>{p}</p>)}</Notice>}
            {!!look.data?.removed.length && f.mode === 'html' && <Notice tone="info" title="Left out for safety">Emails can&apos;t hold these: {look.data.removed.join(', ')}.</Notice>}
            <MessagePreview channel={k.channel} shown={look.data} note="With made-up details. Each person gets their own." />
          </div>
        </Panel>
      }
    >
      <CantSend ready={k.ready} channel={k.channel} />
      <SwitchedOff why={k.off} />
      <FormSection title="Template" hint={k.key === FREE ? 'You send it yourself, on any day.' : `${k.when} Goes to: ${k.to.toLowerCase()}.`}>
        <Input label="Name" value={f.name} onChange={(e) => set({ name: e.target.value })} required minLength={2} maxLength={100} placeholder="For example: Christmas" help="Only you and your colleagues see it." />
        {!sms && <FieldText label="Subject" value={f.subject} onChange={(subject) => set({ subject })} fields={k.fields.filter((x) => x.type === 'text')} maxLength={200} />}
        {canUse && <Switch checked={use} onChange={setUse} label="Use it from now on" help="Off: it is saved, and you can start using it later." />}
      </FormSection>
      {sms ? (
        <FormSection title="Message">
          <FieldText label="Words" rows={6} value={f.body} onChange={(body) => set({ body })} fields={k.fields} maxLength={480} />
        </FormSection>
      ) : (
        <>
          <FormSection title="Design">
            <Segmented label="How to make it" value={f.mode} onChange={mode} items={[{ value: 'blocks', label: 'Blocks' }, { value: 'html', label: 'HTML' }]} />
            {f.mode === 'blocks' && f.design ? <BlockEditor design={f.design} onChange={(design) => set({ design })} fields={k.fields} /> : (
              <>
                <FieldText label="HTML" rows={22} mono value={f.body} onChange={(body) => set({ body })} fields={k.fields} maxLength={60000} help="Write it, paste it, or bring a file. {{#note}}…{{/note}} around a part shows it only when there is a note." />
                <label className="inline-flex h-8 cursor-pointer items-center rounded-ctl border border-edge bg-surface px-3 text-xs font-medium text-fg focus-within:ring-2 focus-within:ring-brand hover:bg-surface-2">Open an HTML file<input type="file" accept=".html,.htm,text/html" className="sr-only" onChange={file} /></label>
              </>
            )}
          </FormSection>
          {f.mode === 'blocks' && f.design && <FormSection title="Colours and font"><DesignLook design={f.design} onChange={(design) => set({ design })} brand={/^#[0-9a-f]{6}$/i.test(brandNow()) ? brandNow() : DEFAULT_BRAND} /></FormSection>}
        </>
      )}
      <Confirm open={back} onClose={() => setBack(false)} onConfirm={() => { set({ mode: 'blocks' }); setBack(false); }} title="Go back to blocks?" confirmLabel="Use blocks">
        What you changed in the HTML isn&apos;t in the blocks. The HTML stays here until you leave this page.
      </Confirm>
    </FormPage>
  );
}
