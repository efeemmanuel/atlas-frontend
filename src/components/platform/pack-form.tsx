'use client';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, FormPage, FormSection, Input, Segmented, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useForm } from '@/lib/records';
import { FeatureTicks } from './feature-ticks';
import { Flow } from './flow';
import { PackCard } from './pack-card';
import { Swatches } from './swatches';
import { Art, businesses, Feature, Model, Pack } from './types';
import { useWhoGetsIt } from './who-gets-it';

const ART: { value: Art; label: string }[] = [{ value: 'truck', label: 'Truck' }, { value: 'van', label: 'Van' }, { value: 'warehouse', label: 'Warehouse' }, { value: 'store', label: 'Shop' }, { value: 'parcel', label: 'Parcel' }];
const BACK = { href: '/platform/packs', label: 'Sector packs' };

/** Changing one of the three packs. */
export function PackForm({ pack, features, models }: { pack: Pack; features: Feature[]; /** The kinds of business in it. */ models: Model[] }) {
  const router = useRouter();
  const toast = useToast();
  const { f, set, bind, dirty } = useForm({ name: pack.name, description: pack.description, art: pack.art, color: pack.color, features: pack.features });
  const nameOf = (key: string) => features.find((x) => x.key === key)?.name ?? key;
  const standard = f.features.length === pack.standard.length && pack.standard.every((k) => f.features.includes(k));
  const shown = features.filter((x) => pack.allowed.includes(x.key));
  const { save, busy, error, dialog } = useWhoGetsIt(`packId=${pack.id}`, pack.name);
  const submit = () =>
    save((applyTo) => api(`/platform/packs/${pack.id}`, { method: 'PATCH', body: { ...f, applyTo } }), () => {
      toast(`${f.name} saved.`);
      router.replace(BACK.href);
    });
  return (
    <FormPage back={BACK} title={`Edit ${pack.name}`} onClose={() => router.push(BACK.href)} onSubmit={submit} submitLabel="Save pack" busy={busy} error={error} dirty={dirty} after={dialog} summary={<PackCard pack={f} features={features} kinds={models.map((m) => m.name)} usedBy={false} />}>
      <FormSection title="The card">
        <Input label="Name" required minLength={2} maxLength={80} {...bind('name')} />
        <Textarea label="One line about it" rows={2} maxLength={200} {...bind('description')} />
        <div className="space-y-2">
          <p className="text-sm font-medium text-fg">Picture</p>
          <div className="no-scrollbar overflow-x-auto"><Segmented label="Picture" value={f.art} onChange={(art) => set({ art })} items={ART} /></div>
        </div>
        <Swatches label="Colour" value={f.color} onChange={(color) => set({ color })} />
      </FormSection>
      {models.length > 0 && (
        <FormSection title="Kinds of business" hint="Open one to change its name, its description and its features. A business can be one of them, or several.">
          <ul className="grid gap-3 sm:grid-cols-2">
            {models.map((m) => (
              <li key={m.key} className="flex">
                <Link href={`/platform/packs/${pack.id}/${m.key}`} className="group flex w-full flex-col rounded-ctl border border-edge p-4 transition hover:border-brand hover:bg-brand-soft">
                  <span className="flex items-start justify-between gap-2 text-sm font-semibold text-fg">{m.name}<ChevronRight aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-fg" /></span>
                  <span className="mt-1 text-sm text-muted">{m.description}</span>
                  <Flow of={m} />
                  <span className="mt-3 flex flex-wrap gap-1.5">{[...m.always, ...m.features.filter((x) => x.on).map((x) => x.key)].map((k) => <span key={k} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs text-fg">{nameOf(k)}</span>)}</span>
                  <span className="mt-auto pt-3 text-xs text-muted">{m.tenants ? `Used by ${businesses(m.tenants)}` : 'Not used yet'}</span>
                </Link>
              </li>
            ))}
          </ul>
        </FormSection>
      )}
      {(!models.length || pack.withoutKind > 0) && (
        <FormSection title={models.length ? 'Businesses without a kind' : 'Features'} hint={models.length ? `${businesses(pack.withoutKind)} ${pack.withoutKind === 1 ? 'has' : 'have'} this pack and no kind of business yet, and ${pack.withoutKind === 1 ? 'gets' : 'get'} these features. Choose a kind in the business's setup, and this part goes away.` : 'What every business with this pack gets.'}>
          <FeatureTicks features={features} only={shown} value={f.features} onChange={(v) => set({ features: v })} />
          {!standard && <div><Button type="button" size="sm" variant="secondary" onClick={() => set({ features: pack.standard })}>Put back the usual features</Button></div>}
        </FormSection>
      )}
    </FormPage>
  );
}
