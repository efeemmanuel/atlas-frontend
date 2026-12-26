/** Changing what a business has: its plan, limits and price. */
'use client';
import { useParams, useRouter } from 'next/navigation';
import { CatalogError, SetupFields } from '@/components/platform/setup-fields';
import { Plan, TenantDetail, useGet } from '@/components/platform/types';
import { FormPage, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useForm, useSave } from '@/lib/records';

export default function SetupPage() {
  const { id } = useParams<{ id: string }>();
  const key = useRouter().bfcacheId;
  const plans = useGet<Plan[]>('/platform/plans');
  const tenant = useGet<TenantDetail>(`/platform/tenants/${id}`);
  return plans.data && tenant.data ? <SetupForm key={key} tenant={tenant.data} plans={plans.data} /> : <CatalogError error={plans.error || tenant.error} />;
}

function SetupForm({ tenant: t, plans }: { tenant: TenantDetail; plans: Plan[] }) {
  const router = useRouter();
  const toast = useToast();
  const back = { href: `/platform/tenants/${t.id}`, label: t.name };
  const { f, set, dirty } = useForm({ setup: t.setup });
  const { busy, error, run } = useSave();
  const save = () =>
    run(async () => {
      await api(`/platform/tenants/${t.id}/setup`, { method: 'PUT', body: f.setup });
      toast(`${t.name} is up to date.`);
      router.replace(back.href);
    });
  return (
    <FormPage back={back} title={`What ${t.name} has`} onClose={() => router.push(back.href)} onSubmit={save} submitLabel="Save" busy={busy} error={error} dirty={dirty}>
      <SetupFields value={f.setup} onChange={(setup) => set({ setup })} plans={plans} had={t.setup} />
    </FormPage>
  );
}
