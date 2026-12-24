/**
 * What one business gets: its packs (any number) and its plan. The packs decide the features; to change those, edit the pack.
 * The API works out the features after every change, so what is shown here is what will be saved.
 */
'use client';
import { useEffect, useState } from 'react';
import { SceneTicks } from '@/components/three/scene-choice';
import { ThemeTicks } from '@/components/theme-choice';
import { Button, FormSection, Input, Notice, Select, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { SCENE_PACKS, THEMES } from '@/lib/appearance';
import { useDebounced } from '@/lib/records';
import { ExtraTicks } from './extras';
import { PackCard } from './pack-card';
import { Catalog, Plan, priceOf, Resolved, Setup } from './types';

/** The features a setup gives, kept up to date. The last answer stays while the next one loads. */
export function usePreview(setup: Setup) {
  const body = useDebounced(JSON.stringify({ packIds: setup.packIds, planId: setup.planId, features: setup.features, limits: { extras: setup.limits.extras ?? [] } }), 150);
  const [features, setFeatures] = useState<Resolved[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    api<Resolved[]>('/platform/preview', { method: 'POST', body: JSON.parse(body) }).then(
      (r) => { if (current) { setFeatures(r); setError(''); } },
      (e) => current && setError(e.message),
    );
    return () => {
      current = false;
    };
  }, [body]);
  return { features, error };
}

/** What the business will have, beside the form. */
export function SetupSummary({ features, setup, catalog }: { features?: Resolved[]; setup: Setup; catalog: Catalog }) {
  const on = features?.filter((f) => f.on) ?? [];
  const held = features?.filter((f) => f.why === 'plan') ?? [];
  const plan = catalog.plans.find((p) => p.id === setup.planId);
  return (
    <section className="panel p-5">
      <h2 className="text-[15px] font-semibold tracking-tight text-fg">What they get</h2>
      <p className="mt-1 text-sm text-muted">{catalog.packs.filter((p) => setup.packIds.includes(p.id)).map((p) => p.name).join(' + ') || 'No pack chosen'}{plan && ` · ${plan.name}`}</p>
      <p aria-live="polite" className="mt-4 text-2xl font-semibold tabular-nums text-fg">{on.length} <span className="text-sm font-normal text-muted">{on.length === 1 ? 'feature' : 'features'}</span></p>
      <ul className="mt-3 flex flex-wrap gap-1.5">{on.map((f) => <li key={f.key} className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-fg">{f.name}</li>)}</ul>
      {held.length > 0 && <p className="mt-3 text-xs text-muted">In the packs, but not in this plan: {held.map((f) => f.name).join(', ')}.</p>}
    </section>
  );
}

/** Analytics is an add-on: alone it has nothing to look at. The API refuses it too. */
export const onlyAnalytics = (catalog: Catalog, setup: Setup) => setup.packIds.length > 0 && setup.packIds.every((id) => catalog.packs.find((p) => p.id === id)?.key === 'analytics');

export function SetupFields({ value, onChange, catalog, had, prices }: {
  value: Setup;
  onChange: (s: Setup) => void;
  catalog: Catalog;
  /** What it had before this form: a retired pack or plan stays in the choices only then. */
  had?: Setup;
  /** Prices it keeps for extras it has. */
  prices?: Record<string, number>;
}) {
  const set = (c: Partial<Setup>) => onChange({ ...value, ...c });
  const packs = catalog.packs.filter((p) => p.status === 'active' || had?.packIds.includes(p.id));
  const plans = catalog.plans.filter((p) => p.status === 'active' || had?.planId === p.id);
  const plan = plans.find((p) => p.id === value.planId);
  const toggle = (id: string) => set({ packIds: value.packIds.includes(id) ? value.packIds.filter((x) => x !== id) : [...value.packIds, id] });
  // Another plan has its own list of extras: what it doesn't offer goes.
  const changePlan = (planId: string | null) => {
    const offered = plans.find((p) => p.id === planId)?.addOns ?? {};
    const { extras = [], ...limits } = value.limits;
    const kept = extras.filter((k) => k in offered || (planId === had?.planId && had?.limits.extras?.includes(k)));
    set({ planId, limits: kept.length ? { ...limits, extras: kept } : limits });
  };
  const own = catalog.features.filter((f) => f.key in value.features);

  return (
    <>
      <FormSection title="Sector packs" hint="Logistics, Supply chain, or both. Analytics goes on top of either. To change what a pack holds, edit it under Sector packs.">
        <div role="group" aria-label="Sector packs" className="grid gap-4 sm:grid-cols-2">
          {packs.map((p, i) => <PackCard key={p.id} pack={p} index={i} features={catalog.features} selected={value.packIds.includes(p.id)} onToggle={() => toggle(p.id)} />)}
        </div>
        {own.length > 0 && (
          <Notice tone="info" title="This business doesn't match its packs">
            <p>It kept its own settings for {own.map((f) => f.name).join(', ')}, from when a pack changed for new businesses only or from before packs.</p>
            <div className="mt-2"><Button size="sm" variant="secondary" onClick={() => set({ features: {} })}>Use its packs only</Button></div>
          </Notice>
        )}
      </FormSection>

      <FormSection title="Plan" hint="The price, the limits, and which features, themes and 3D packs may be used.">
        {plans.length ? (
          <Select label="Plan" value={value.planId ?? ''} onChange={(e) => changePlan(e.target.value || null)} help={plan ? plan.description : 'Without a plan there is no price and no limit.'}>
            <option value="">No plan</option>
            {plans.map((p) => <option key={p.id} value={p.id}>{p.name} ({priceOf(p)}){p.status === 'retired' ? ', retired' : ''}</option>)}
          </Select>
        ) : <p className="text-sm text-muted">There are no plans yet. You can make them under Plans and give this business one later.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Limit label="People" name="maxUsers" value={value} plan={plan} onChange={onChange} />
          <Limit label="Branches" name="maxBranches" value={value} plan={plan} onChange={onChange} />
          {plan && <Input label={`Own price (${plan.currency})`} type="number" min={0} step="0.01" inputMode="decimal" placeholder={`${plan.price}`} help="Leave empty for the plan's price." value={value.limits.price ?? ''} onChange={(e) => set({ limits: { ...value.limits, price: e.target.value === '' ? undefined : Number(e.target.value) } })} />}
        </div>
        <OwnLooks what="themes" value={value} plan={plan} onChange={onChange} />
        <OwnLooks what="scenePacks" value={value} plan={plan} onChange={onChange} />
      </FormSection>
      {plan && <ExtraTicks value={value} onChange={onChange} plan={plan} catalog={catalog} had={had?.planId === plan.id ? had.limits.extras : undefined} prices={had?.planId === plan.id ? prices : undefined} />}
    </>
  );
}

/** As the plan says, no limit, or a number of its own. */
function Limit({ label, name, value, plan, onChange }: { label: string; name: 'maxUsers' | 'maxBranches'; value: Setup; plan?: Plan; onChange: (s: Setup) => void }) {
  const own = value.limits[name];
  const kind = own === undefined ? 'plan' : own === null ? 'none' : 'own';
  const put = (v: number | null | undefined) => onChange({ ...value, limits: { ...value.limits, [name]: v } });
  const planned = plan?.[name] ?? null;
  return (
    <div className="space-y-2">
      <Select label={label} value={kind} onChange={(e) => put(e.target.value === 'plan' ? undefined : e.target.value === 'none' ? null : (planned ?? 10))}>
        <option value="plan">{plan ? `As in the plan (${planned ?? 'no limit'})` : 'No limit'}</option>
        {plan && <option value="none">No limit</option>}
        <option value="own">Own limit</option>
      </Select>
      {kind === 'own' && <Input aria-label={`Most ${label.toLowerCase()}`} type="number" min={1} step={1} required value={Number.isNaN(own) ? '' : own!} onChange={(e) => put(e.target.value === '' ? NaN : Number(e.target.value))} />}
    </div>
  );
}

const LOOKS = {
  themes: { label: 'Themes', every: 'Every theme', all: THEMES, Ticks: ThemeTicks },
  scenePacks: { label: '3D packs', every: 'Every 3D pack', all: SCENE_PACKS, Ticks: SceneTicks },
};
/** The themes or 3D packs of its plan, or a choice of its own at no extra price. */
function OwnLooks({ what, value, plan, onChange }: { what: keyof typeof LOOKS; value: Setup; plan?: Plan; onChange: (s: Setup) => void }) {
  const { label, every, all, Ticks } = LOOKS[what];
  const own = value.limits[what];
  const put = (v: string[] | null | undefined) => onChange({ ...value, limits: { ...value.limits, [what]: v } });
  const inPlan = plan?.[what];
  const planned = all.filter((t) => !inPlan || inPlan.includes(t.key));
  const kind = own === undefined ? 'plan' : own === null ? 'all' : 'own';
  return (
    <div className="space-y-4">
      <Select label={label} value={kind} onChange={(e) => put(e.target.value === 'plan' ? undefined : e.target.value === 'all' ? null : planned.map((t) => t.key))} help={kind === 'plan' && inPlan ? planned.map((t) => t.name).join(', ') : undefined}>
        <option value="plan">{inPlan ? `As in the plan (${planned.length} of ${all.length})` : every}</option>
        {inPlan && <option value="all">{every}</option>}
        <option value="own">Own choice, at no extra price</option>
      </Select>
      {own && <Ticks value={own} onChange={put} />}
    </div>
  );
}

export function CatalogError({ error }: { error: string }) {
  return error ? <Notice>{error}</Notice> : <Skeleton className="h-96 w-full" />;
}
