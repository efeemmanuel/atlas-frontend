/** Changing what a business has: packs, kind of business, plan, limits and price. */
'use client';
import { useParams, useRouter } from 'next/navigation';
import { CatalogError, SetupFields, SetupSummary, usePreview } from '@/components/platform/setup-fields';
import { Catalog, TenantDetail, useCatalog, useGet } from '@/components/platform/types';
import { Confirm, FormPage, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useForm, useSave } from '@/lib/records';
import { useState } from 'react';

export default function SetupPage() {
  const { id } = useParams<{ id: string }>();
  const key = useRouter().bfcacheId;
  const { catalog, error } = useCatalog();
  const tenant = useGet<TenantDetail>(`/platform/tenants/${id}`);
  return catalog && tenant.data ? <SetupForm key={key} tenant={tenant.data} catalog={catalog} /> : <CatalogError error={error || tenant.error} />;
}

function SetupForm({ tenant: t, catalog }: { tenant: TenantDetail; catalog: Catalog }) {
  const router = useRouter();
  const toast = useToast();
  const back = { href: `/platform/tenants/${t.id}`, label: t.name };
  const { f, set, dirty } = useForm({ setup: t.setup });
  const preview = usePreview(f.setup);
  const { busy, error, run } = useSave();
  const [losing, setLosing] = useState<string[]>([]);
  const save = () =>
    run(async () => {
      try {
        await api(`/platform/tenants/${t.id}/setup`, { method: 'PUT', body: f.setup });
      } finally {
        setLosing([]);
      }
      toast(`${t.name} is up to date.`);
      router.replace(back.href);
    });
  // Features they use today and would no longer see: worth a question first. Asked of the API again, as the preview may still be catching up.
  const check = () =>
    run(async () => {
      const { packIds, models, planId, features, limits } = f.setup;
      const next = await api<TenantDetail['features']>('/platform/preview', { method: 'POST', body: { packIds, models, planId, features, limits: { extras: limits.extras ?? [] } } });
      const lost = next.filter((x) => !x.on && t.features.find((o) => o.key === x.key)?.on).map((x) => x.name);
      if (lost.length) setLosing(lost);
      else await save();
    });
  return (
    <>
      <FormPage back={back} title={`What ${t.name} has`} onClose={() => router.push(back.href)} onSubmit={check} submitLabel="Save" busy={busy} error={error || preview.error} dirty={dirty} summary={<SetupSummary features={preview.features} setup={f.setup} catalog={catalog} />}>
        <SetupFields value={f.setup} onChange={(setup) => set({ setup })} catalog={catalog} preview={preview} had={t.setup} prices={t.extraPrices} />
      </FormPage>
      <Confirm open={!!losing.length} onClose={() => setLosing([])} onConfirm={save} title={`Hide ${losing.length === 1 ? losing[0] : `${losing.length} features`} from ${t.name}?`} confirmLabel="Save" busy={busy}>
        <p>Everyone there stops seeing {losing.join(', ')} straight away. Nothing is deleted: give it back and it is all still there.</p>
      </Confirm>
    </>
  );
}
