/** One kind of business: what it is called, what it does, and what is ticked when a business is one. */
'use client';
import { useRouter } from 'next/navigation';
import { Button, Checkbox, FormPage, FormSection, Input, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useForm } from '@/lib/records';
import { Flow } from './flow';
import { businesses, Feature, Model, Pack } from './types';
import { useWhoGetsIt } from './who-gets-it';

export function KindForm({ pack, kind, features }: { pack: Pack; kind: Model; features: Feature[] }) {
  const router = useRouter();
  const toast = useToast();
  const back = { href: `/platform/packs/${pack.id}`, label: pack.name };
  const { f, set, bind, dirty } = useForm({ name: kind.name, description: kind.description, features: kind.features.filter((x) => x.on).map((x) => x.key) });
  const { save, busy, error, dialog } = useWhoGetsIt(`kind=${kind.key}`, kind.name);
  const of = (key: string) => features.find((x) => x.key === key);
  const nameOf = (key: string) => of(key)?.name ?? key;
  const has = (key: string) => kind.always.includes(key) || f.features.includes(key);
  const inOrder = (keys: string[]) => kind.features.map((x) => x.key).filter((k) => keys.includes(k));
  const usual = f.features.length === kind.usual.length && kind.usual.every((k) => f.features.includes(k));
  const submit = () =>
    save((applyTo) => api(`/platform/models/${kind.key}`, { method: 'PATCH', body: { ...f, applyTo } }), () => {
      toast(`${f.name} saved.`);
      router.replace(back.href);
    });
  const groups = [{ name: `Only for this kind`, list: kind.features.filter((x) => !x.shared) }, { name: `Any kind in ${pack.name} can have`, list: kind.features.filter((x) => x.shared) }].filter((g) => g.list.length);
  /** What else comes along, or what is lost without it. */
  const note = (x: Model['features'][number], on: boolean) => {
    const more = (of(x.key)?.requires ?? []).filter((r) => !has(r)).map(nameOf);
    return on ? (more.length ? `Brings ${more.join(' and ')} with it.` : undefined) : x.without;
  };
  return (
    <FormPage back={back} title={kind.name} onClose={() => router.push(back.href)} onSubmit={submit} busy={busy} error={error} dirty={dirty} after={dialog} summary={
      <section className="panel p-5">
        <h2 className="text-[15px] font-semibold tracking-tight text-fg">{f.name || 'No name yet'}</h2>
        <p className="mt-1 text-sm text-muted">{f.description}</p>
        <Flow of={kind} />
        <p className="mt-4 text-xs text-muted">A new one starts with</p>
        <ul className="mt-2 flex flex-wrap gap-1.5">{[...kind.always, ...f.features].map((k) => <li key={k} className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-fg">{nameOf(k)}</li>)}</ul>
        <p className="mt-4 text-xs text-muted">{kind.tenants ? `${businesses(kind.tenants)} ${kind.tenants === 1 ? 'is' : 'are'} this kind now.` : 'No business is this kind yet.'}</p>
      </section>
    }>
      <FormSection title="Name and description" hint="Shown wherever somebody chooses a kind of business, and to the business itself in its Settings.">
        <Input label="Name" required minLength={2} maxLength={80} {...bind('name')} />
        <Textarea label="What such a business does" required rows={2} minLength={10} maxLength={200} {...bind('description')} />
      </FormSection>
      <FormSection title="Features" hint="What is ticked when a business is this kind. You can still change it for one business in its own setup.">
        <p className="text-sm text-muted">Always there: <span className="text-fg">{kind.always.map(nameOf).join(', ')}</span>.</p>
        {groups.map((g) => (
          <div key={g.name} className="space-y-4">
            <h3 className="text-sm font-semibold text-fg">{g.name}</h3>
            <div role="group" aria-label={g.name} className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {g.list.map((x) => {
                const on = f.features.includes(x.key);
                return <Checkbox key={x.key} label={nameOf(x.key)} help={x.about} note={note(x, on)} checked={on} onChange={() => set({ features: inOrder(on ? f.features.filter((k) => k !== x.key) : [...f.features, x.key]) })} />;
              })}
            </div>
          </div>
        ))}
        {!usual && <div><Button type="button" size="sm" variant="secondary" onClick={() => set({ features: inOrder(kind.usual) })}>Put back the usual features</Button></div>}
      </FormSection>
    </FormPage>
  );
}
