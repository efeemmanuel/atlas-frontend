'use client';
import { useRouter } from 'next/navigation';
import { FormPage, FormSection, Input, Segmented, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useForm } from '@/lib/records';
import { FeatureTicks } from './feature-ticks';
import { PackCard } from './pack-card';
import { Swatches } from './swatches';
import { Art, Feature, Pack } from './types';
import { useWhoGetsIt } from './who-gets-it';

const ART: { value: Art; label: string }[] = [{ value: 'truck', label: 'Truck' }, { value: 'van', label: 'Van' }, { value: 'warehouse', label: 'Warehouse' }, { value: 'store', label: 'Shop' }, { value: 'parcel', label: 'Parcel' }];
const BACK = { href: '/platform/packs', label: 'Sector packs' };

/** Changing one of the three packs. */
export function PackForm({ pack, features }: { pack: Pack; features: Feature[] }) {
  const router = useRouter();
  const toast = useToast();
  const { f, set, bind, dirty } = useForm({ name: pack.name, description: pack.description, art: pack.art, color: pack.color, features: pack.features });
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
      <FormSection title="Features" hint="What a business with this pack starts with. You can still change it for each business.">
        <FeatureTicks features={features} value={f.features} onChange={(v) => set({ features: v })} />
      </FormSection>
    </FormPage>
  );
}
