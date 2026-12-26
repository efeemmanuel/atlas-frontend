/** Bringing in a business: its details, what it gets, its look, and who runs it. */
'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { TEAM_SIZES, TeamSize } from '@/components/admin/types';
import { ThemeChoice } from '@/components/theme-choice';
import { Button, FormPage, FormSection, Input, ListSelect, Select, Steps, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { DEFAULT_BRAND, Theme, THEMES } from '@/lib/appearance';
import { useForm, useSave } from '@/lib/records';
import { Invited, InviteLink } from './invite-result';
import { kindMissing, onlyAnalytics, SetupFields, SetupSummary, usePreview } from './setup-fields';
import { Swatches } from './swatches';
import { Catalog, Setup, useGet } from './types';

const STEPS = ['Business', 'Packs & plan', 'Look', 'First admin'];
const BACK = { href: '/platform/tenants', label: 'Businesses' };

export function NewTenant({ catalog }: { catalog: Catalog }) {
  const router = useRouter();
  const toast = useToast();
  const countries = useGet<{ code: string; name: string }[]>('/platform/countries');
  const [step, setStep] = useState(0);
  const [made, setMade] = useState<{ id: string; invited: Invited } | null>(null);
  const { busy, error, setError, run } = useSave();
  const { f, set, bind, dirty } = useForm({ name: '', country: 'NG', teamSize: '' as TeamSize | '', setup: { packIds: [], models: [], planId: null, features: {}, limits: {} } as Setup, theme: 'glass' as Theme, color: DEFAULT_BRAND, fullName: '', email: '', phone: '' });
  const preview = usePreview(f.setup);
  const { themes: own, extras = [] } = f.setup.limits;
  const listed = own !== undefined ? own : catalog.plans.find((p) => p.id === f.setup.planId)?.themes;
  const allowed = THEMES.map((t) => t.key as string).filter((k) => !listed || listed.includes(k) || extras.includes(`theme:${k}`));

  const go = (to: number) => {
    setError('');
    setStep(to);
    window.scrollTo({ top: 0 });
  };
  const submit = () => {
    if (step === 1 && !f.setup.packIds.length) return setError('Choose at least one sector pack.');
    if (step === 1 && onlyAnalytics(catalog, f.setup)) return setError('Analytics needs records to work on. Choose Logistics or Supply chain with it.');
    const open = step === 1 && kindMissing(catalog, f.setup);
    if (open) return setError(`Tick what kind of business it is under ${open.name}.`);
    if (step === 1 && !allowed.length) return setError('Choose at least one theme.');
    // A look their plan doesn't have can't be the first one.
    if (step === 1 && !allowed.includes(f.theme)) set({ theme: allowed[0] as Theme });
    if (step === 2 && !allowed.includes(f.theme)) return setError('That theme is not in their plan. Choose another, or go back and add it for this business.');
    if (step < STEPS.length - 1) return go(step + 1);
    run(async () => {
      const t = await api('/platform/tenants', {
        method: 'POST',
        body: {
          name: f.name,
          country: f.country,
          teamSize: f.teamSize || undefined,
          setup: f.setup,
          branding: { theme: f.theme, ...(f.color !== DEFAULT_BRAND && { brandColor: f.color }) },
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
        error={error || preview.error}
        dirty={dirty && !made}
        actions={step > 0 && <Button variant="ghost" onClick={() => go(step - 1)}>Back</Button>}
        summary={<SetupSummary features={preview.features} setup={f.setup} catalog={catalog} />}
      >
        <div className="border-b border-line pb-6"><Steps label="Steps" items={STEPS.map((label) => ({ label }))} current={step} /></div>
        {step === 0 && (
          <FormSection title="The business" hint="The country sets its currency, time zone and phone numbers. They can change them later in Settings.">
            <Input label="Business name" required minLength={2} maxLength={150} {...bind('name')} />
            <ListSelect label="Country" required value={f.country} onChange={(country) => set({ country })} options={(countries.data ?? [{ code: 'NG', name: 'Nigeria' }]).map((c) => ({ id: c.code, label: c.name }))} />
            <Select label="How many people work there?" required value={f.teamSize} onChange={(e) => set({ teamSize: e.target.value as TeamSize })} help={f.teamSize ? { one: 'No approvals. They start by themselves once somebody else joins.', few: 'A second person is asked only where goods or money go missing.', many: 'A second person approves everything.' }[f.teamSize] : 'This decides when a second person has to approve. They can change it in Settings.'}>
              <option value="">Choose</option>
              {TEAM_SIZES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </FormSection>
        )}
        {step === 1 && <SetupFields value={f.setup} onChange={(setup) => { setError(''); set({ setup }); }} catalog={catalog} preview={preview} />}
        {step === 2 && (
          <FormSection title="How it looks" hint="Or leave it as it is. Their admin can change it any time under Appearance, and add a logo there.">
            <ThemeChoice value={f.theme} onChange={(theme) => { setError(''); set({ theme }); }} color={f.color} allowed={allowed} />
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
