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

/** pack: the one being changed. from: the one a new pack is copied from. */
export function PackForm({ pack, from, features }: { pack?: Pack; from?: Pack; features: Feature[] }) {
  const router = useRouter();
  const toast = useToast();
  const base = pack ?? from;
  const { f, set, bind, dirty } = useForm({ name: pack?.name ?? (from ? `${from.name} copy` : ''), description: base?.description ?? '', art: base?.art ?? ('parcel' as Art), color: base?.color ?? '#0f766e', features: base?.features ?? [] });
  const { save, busy, error, dialog } = useWhoGetsIt(`packId=${pack?.id}`, pack?.name ?? '');
  const submit = () =>
    save((applyTo) => (pack ? api(`/platform/packs/${pack.id}`, { method: 'PATCH', body: { ...f, applyTo } }) : api('/platform/packs', { method: 'POST', body: f })), () => {
      toast(`${f.name} saved.`);
      router.replace(BACK.href);
    });
  return (
    <FormPage back={BACK} title={pack ? `Edit ${pack.name}` : 'New sector pack'} onClose={() => router.push(BACK.href)} onSubmit={submit} submitLabel="Save pack" busy={busy} error={error} dirty={dirty || (!pack && !!from)} after={dialog} summary={<PackCard pack={f} features={features} usedBy={false} />}>
      <FormSection title="The card">
        <Input label="Name" required minLength={2} maxLength={80} {...bind('name')} placeholder="e.g. Cold chain" />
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
