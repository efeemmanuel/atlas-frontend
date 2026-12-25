'use client';
import { useRouter } from 'next/navigation';
import { SceneTicks } from '@/components/three/scene-choice';
import { ThemeTicks } from '@/components/theme-choice';
import { FormPage, FormSection, Input, Select, Switch, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { SCENE_PACKS, THEMES } from '@/lib/appearance';
import { number, useForm } from '@/lib/records';
import { ExtraPrices } from './extras';
import { FeatureTicks } from './feature-ticks';
import { PlanCard } from './plan-card';
import { Feature, Model, Plan } from './types';
import { useWhoGetsIt } from './who-gets-it';

const BACK = { href: '/platform/plans', label: 'Plans' };
const CURRENCIES = ['NGN', 'GHS', 'KES', 'ZAR', 'XOF', 'USD', 'GBP', 'EUR'];

export function PlanForm({ plan, from, features, models }: { plan?: Plan; from?: Plan; features: Feature[]; models: Model[] }) {
  const router = useRouter();
  const toast = useToast();
  const base = plan ?? from;
  const { f, set, bind, dirty } = useForm({
    name: plan?.name ?? (from ? `${from.name} copy` : ''),
    description: base?.description ?? '',
    price: `${base?.price ?? ''}`,
    currency: base?.currency ?? 'NGN',
    period: base?.period ?? ('monthly' as Plan['period']),
    features: base ? base.features : null,
    themes: base ? base.themes : null,
    scenePacks: base ? base.scenePacks : null,
    addOns: Object.fromEntries(Object.entries(base?.addOns ?? {}).map(([k, v]) => [k, `${v}`])) as Record<string, string>,
    maxUsers: `${base?.maxUsers ?? ''}`,
    maxBranches: `${base?.maxBranches ?? ''}`,
  });
  // A theme or 3D pack the plan includes has no price of its own.
  const included = (key: string) => {
    const [kind, what] = key.split(':');
    const list = kind === 'theme' ? f.themes : kind === 'scene' ? f.scenePacks : [];
    return !list || list.includes(what);
  };
  const addOns = Object.fromEntries(Object.entries(f.addOns).filter(([k, v]) => v !== '' && !included(k)).map(([k, v]) => [k, Number(v)]));
  const body = { ...f, addOns, price: number(f.price) ?? 0, maxUsers: number(f.maxUsers), maxBranches: number(f.maxBranches) };
  const { save, busy, error, dialog } = useWhoGetsIt(`planId=${plan?.id}`, plan?.name ?? '');
  const submit = () =>
    save((applyTo) => (plan ? api(`/platform/plans/${plan.id}`, { method: 'PATCH', body: { ...body, applyTo } }) : api('/platform/plans', { method: 'POST', body })), () => {
      toast(`${f.name} saved.`);
      router.replace(BACK.href);
    });
  return (
    <FormPage back={BACK} title={plan ? `Edit ${plan.name}` : 'New plan'} onClose={() => router.push(BACK.href)} onSubmit={submit} submitLabel="Save plan" busy={busy} error={error} dirty={dirty || (!plan && !!from)} after={dialog} summary={<PlanCard plan={body} features={features} />}>
      <FormSection title="Name and price">
        <Input label="Name" required minLength={2} maxLength={80} {...bind('name')} placeholder="e.g. Growth" />
        <Textarea label="One line about it" rows={2} maxLength={200} {...bind('description')} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Price" type="number" min={0} step="0.01" inputMode="decimal" {...bind('price')} placeholder="0" />
          <Select label="Currency" {...bind('currency')}>{[...new Set([f.currency, ...CURRENCIES])].map((c) => <option key={c}>{c}</option>)}</Select>
          <Select label="Paid" {...bind('period')}><option value="monthly">Every month</option><option value="yearly">Every year</option></Select>
        </div>
      </FormSection>
      <FormSection title="Limits" hint="Leave empty for no limit.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Most people" type="number" min={1} step={1} inputMode="numeric" {...bind('maxUsers')} placeholder="No limit" />
          <Input label="Most branches" type="number" min={1} step={1} inputMode="numeric" {...bind('maxBranches')} placeholder="No limit" />
        </div>
      </FormSection>
      <FormSection title="Themes it allows" hint="Leave the best ones out of a cheaper plan to make them premium. You can also give one business its own under Packs & plan.">
        <Switch label="Every theme" help="Also themes added to Atlas later." checked={f.themes === null} onChange={(all) => set({ themes: all ? null : THEMES.map((t) => t.key) })} />
        {f.themes && <ThemeTicks value={f.themes} onChange={(themes) => set({ themes })} />}
      </FormSection>
      <FormSection title="3D packs it allows" hint="The scenes and models a business can choose from. These work like themes.">
        <Switch label="Every 3D pack" help="Also packs added to Atlas later." checked={f.scenePacks === null} onChange={(all) => set({ scenePacks: all ? null : SCENE_PACKS.map((t) => t.key) })} />
        {f.scenePacks && <SceneTicks value={f.scenePacks} onChange={(scenePacks) => set({ scenePacks })} />}
      </FormSection>
      <FormSection title="Features it allows" hint="A business gets what its packs give, as far as its plan allows it.">
        <Switch label="Every feature" help="Also features added to Atlas later." checked={f.features === null} onChange={(all) => set({ features: all ? null : features.map((x) => x.key) })} />
        {f.features && <FeatureTicks features={features} value={f.features} onChange={(v) => set({ features: v })} />}
      </FormSection>
      <FormSection title="Paid extras" hint="What a business on this plan pays on top for something it doesn't get. Leave empty what you don't offer; 0 gives it for free. You add extras to a business under Packs & plan, and they go on its invoices by themselves.">
        <ExtraPrices value={f.addOns} onChange={(v) => set({ addOns: v })} features={features} models={models} included={included} currency={f.currency} period={f.period} />
      </FormSection>
    </FormPage>
  );
}
