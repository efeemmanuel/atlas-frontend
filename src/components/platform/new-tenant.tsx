/** Bringing in a business: its details, what it gets, its look, and who runs it. */
'use client';
import { Kind, KINDS } from '@/components/kinds';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { TEAM_SIZES, TeamSize } from '@/components/admin/types';
import { Button, FormPage, FormSection, Input, ListSelect, Select, Steps, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { DEFAULT_BRAND } from '@/lib/appearance';
import { useForm, useSave } from '@/lib/records';
import { Invited, InviteLink } from './invite-result';
import { SetupFields } from './setup-fields';
import { Swatches } from './swatches';
import { Plan, Setup, useGet } from './types';

const STEPS = ['Business', 'Plan', 'Look', 'First admin'];
const BACK = { href: '/platform/tenants', label: 'Businesses' };

export function NewTenant({ plans }: { plans: Plan[] }) {
  const router = useRouter();
  const toast = useToast();
  const countries = useGet<{ code: string; name: string }[]>('/platform/countries');
  const [step, setStep] = useState(0);
  const [made, setMade] = useState<{ id: string; invited: Invited } | null>(null);
  const { busy, error, setError, run } = useSave();
  const { f, set, bind, dirty } = useForm({ name: '', delivers: 'others' as Kind, country: 'NG', teamSize: '' as TeamSize | '', setup: { planId: null, limits: {} } as Setup, color: DEFAULT_BRAND, fullName: '', email: '', phone: '' });
  const go = (to: number) => {
    setError('');
    setStep(to);
    window.scrollTo({ top: 0 });
  };
  const submit = () => {
    if (step < STEPS.length - 1) return go(step + 1);
    run(async () => {
      const t = await api('/platform/tenants', {
        method: 'POST',
        body: {
          name: f.name,
          delivers: f.delivers,
          country: f.country,
          teamSize: f.teamSize || undefined,
          setup: f.setup,
          ...(f.color !== DEFAULT_BRAND && { branding: { brandColor: f.color } }),
          admin: { fullName: f.fullName, email: f.email, ...(f.phone.trim() && { phone: f.phone }) },
        },
      });
      if (!t.invitation.emailSent) return setMade({ id: t.id, invited: { ...t.invitation, fullName: f.fullName } });
      toast(`${t.name} is ready. The invitation went to ${f.email}.`);
      router.replace(`/platform/tenants/${t.id}`);
    });
  };

  return (
    <>
      <FormPage
        back={BACK}
        title="Bring in a business"
        onClose={() => router.push(BACK.href)}
        onSubmit={submit}
        submitLabel={step < STEPS.length - 1 ? 'Continue' : 'Create and invite'}
        busy={busy}
        error={error}
        dirty={dirty && !made}
        actions={step > 0 && <Button variant="ghost" onClick={() => go(step - 1)}>Back</Button>}
      >
        <div className="border-b border-line pb-6"><Steps label="Steps" items={STEPS.map((label) => ({ label }))} current={step} /></div>
        {step === 0 && (
          <FormSection title="The business" hint="The country sets its currency, time zone and phone numbers. They can change them later in Settings.">
            <Input label="Business name" required minLength={2} maxLength={150} {...bind('name')} />
            <Select label="What they deliver" value={f.delivers} onChange={(e) => set({ delivers: e.target.value as Kind })}>{KINDS.map((k) => <option key={k.value} value={k.value}>{k.short}</option>)}</Select>
            <ListSelect label="Country" required value={f.country} onChange={(country) => set({ country })} options={(countries.data ?? [{ code: 'NG', name: 'Nigeria' }]).map((c) => ({ id: c.code, label: c.name }))} />
            <Select label="How many people work there?" required value={f.teamSize} onChange={(e) => set({ teamSize: e.target.value as TeamSize })} help={f.teamSize ? { one: 'No approvals. They start by themselves once somebody else joins.', few: 'A second person is asked only where money can go missing.', many: 'A second person approves everything.' }[f.teamSize] : 'This decides when a second person has to approve. They can change it in Settings.'}>
              <option value="">Choose</option>
              {TEAM_SIZES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </FormSection>
        )}
        {step === 1 && <SetupFields value={f.setup} onChange={(setup) => set({ setup })} plans={plans} />}
        {step === 2 && (
          <FormSection title="How it looks" hint="Or leave it as it is. Their admin can change it any time under Settings, Your look, and add a logo there.">
            <Swatches label="Brand colour" value={f.color} onChange={(color) => set({ color })} />
          </FormSection>
        )}
        {step === 3 && (
          <FormSection title="Who runs it" hint={`They get an email to join ${f.name} as its owner, choose their own password, then invite everyone else.`}>
            <Input label="Full name" required minLength={2} maxLength={150} {...bind('fullName')} />
            <Input label="Email" type="email" required maxLength={254} {...bind('email')} />
            <Input label="Phone (optional)" type="tel" maxLength={25} {...bind('phone')} />
          </FormSection>
        )}
      </FormPage>
      {made && <InviteLink invited={made.invited} onDone={() => router.replace(`/platform/tenants/${made.id}`)} />}
    </>
  );
}
