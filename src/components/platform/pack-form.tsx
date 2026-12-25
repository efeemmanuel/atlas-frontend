'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, FormPage, FormSection, Input, Segmented, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useForm } from '@/lib/records';
import { FeatureTicks } from './feature-ticks';
import { PackCard } from './pack-card';
import { Swatches } from './swatches';
import { Art, Feature, Model, Pack } from './types';
import { useWhoGetsIt } from './who-gets-it';

const ART: { value: Art; label: string }[] = [{ value: 'truck', label: 'Truck' }, { value: 'van', label: 'Van' }, { value: 'warehouse', label: 'Warehouse' }, { value: 'store', label: 'Shop' }, { value: 'parcel', label: 'Parcel' }];
const BACK = { href: '/platform/packs', label: 'Sector packs' };

/** Changing one of the three packs. */
export function PackForm({ pack, features, models }: { pack: Pack; features: Feature[]; /** The kinds of business in it. */ models: Model[] }) {
  const router = useRouter();
  const toast = useToast();
  const { f, set, bind, dirty } = useForm({ name: pack.name, description: pack.description, art: pack.art, color: pack.color, features: pack.features });
  const [all, setAll] = useState(false);
  const nameOf = (key: string) => features.find((x) => x.key === key)?.name ?? key;
  const standard = f.features.length === pack.standard.length && pack.standard.every((k) => f.features.includes(k));
  const shown = features.filter((x) => all || pack.standard.includes(x.key) || f.features.includes(x.key));
  const { save, busy, error, dialog } = useWhoGetsIt(`packId=${pack.id}`, pack.name);
  const submit = () =>
    save((applyTo) => api(`/platform/packs/${pack.id}`, { method: 'PATCH', body: { ...f, applyTo } }), () => {
      toast(`${f.name} saved.`);
      router.replace(BACK.href);
    });
  return (
    <FormPage back={BACK} title={`Edit ${pack.name}`} onClose={() => router.push(BACK.href)} onSubmit={submit} submitLabel="Save pack" busy={busy} error={error} dirty={dirty} after={dialog} summary={<PackCard pack={f} features={features} usedBy={false} />}>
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
        <FormSection title="Kinds of business" hint="A business in this pack is one of these, or several. Choose them, and tick their features, in the business's own setup.">
          <ul className="grid gap-3 sm:grid-cols-2">
            {models.map((m) => (
              <li key={m.key} className="rounded-ctl border border-line p-4">
                <h3 className="text-sm font-semibold text-fg">{m.name}</h3>
                <p className="mt-1 text-sm text-muted">{m.description}</p>
                <p className="mt-3 text-xs text-muted">Starts with <span className="text-fg">{[...m.always, ...m.features.filter((x) => x.on).map((x) => x.key)].map(nameOf).join(', ')}</span>.</p>
              </li>
            ))}
          </ul>
        </FormSection>
      )}
      <FormSection title={models.length ? 'Features without a kind of business' : 'Features'} hint={models.length ? 'Only for a business where no kind is ticked. The others follow their kind.' : 'What every business with this pack gets.'}>
        <FeatureTicks features={features} only={shown} value={f.features} onChange={(v) => set({ features: v })} />
        <div className="flex flex-wrap gap-2">
          {!standard && <Button type="button" size="sm" variant="secondary" onClick={() => set({ features: pack.standard })}>Put back the usual features</Button>}
          {(all || shown.length < features.length) && <Button type="button" size="sm" variant="ghost" onClick={() => setAll(!all)}>{all ? 'Hide features of other packs' : 'Show features of other packs'}</Button>}
        </div>
      </FormSection>
    </FormPage>
  );
}
