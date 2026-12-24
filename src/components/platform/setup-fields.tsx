/**
 * What one business gets: its packs (any number) and its plan. The packs decide the features; to change those, edit the pack.
 * The API works out the features after every change, so what is shown here is what will be saved.
 */
'use client';
import { useEffect, useState } from 'react';
import { ThemeTicks } from '@/components/theme-choice';
import { Button, FormSection, Input, Notice, Select, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { THEMES } from '@/lib/appearance';
import { useDebounced } from '@/lib/records';
import { PackCard } from './pack-card';
import { Catalog, Plan, priceOf, Resolved, Setup } from './types';

/** The features a setup gives, kept up to date. The last answer stays while the next one loads. */
export function usePreview(setup: Setup) {
  const body = useDebounced(JSON.stringify({ packIds: setup.packIds, planId: setup.planId, features: setup.features }), 150);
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

export function SetupFields({ value, onChange, catalog, had }: {
  value: Setup;
  onChange: (s: Setup) => void;
  catalog: Catalog;
  /** What it had before this form: a retired pack or plan stays in the choices only then. */
  had?: Setup;
}) {
  const set = (c: Partial<Setup>) => onChange({ ...value, ...c });
  const packs = catalog.packs.filter((p) => p.status === 'active' || had?.packIds.includes(p.id));
  const plans = catalog.plans.filter((p) => p.status === 'active' || had?.planId === p.id);
  const plan = plans.find((p) => p.id === value.planId);
  const toggle = (id: string) => set({ packIds: value.packIds.includes(id) ? value.packIds.filter((x) => x !== id) : [...value.packIds, id] });
  const own = catalog.features.filter((f) => f.key in value.features);

  return (
    <>
      <FormSection title="Sector packs" hint="Each pack brings its own features. Choose one or more. To change what a pack holds, edit it under Sector packs.">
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

      <FormSection title="Plan" hint="The price, the limits, and which features and themes may be used.">
        {plans.length ? (
          <Select label="Plan" value={value.planId ?? ''} onChange={(e) => set({ planId: e.target.value || null })} help={plan ? plan.description : 'Without a plan there is no price and no limit.'}>
            <option value="">No plan</option>
            {plans.map((p) => <option key={p.id} value={p.id}>{p.name} ({priceOf(p)}){p.status === 'retired' ? ', retired' : ''}</option>)}
          </Select>
        ) : <p className="text-sm text-muted">There are no plans yet. You can make them under Plans and give this business one later.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Limit label="People" name="maxUsers" value={value} plan={plan} onChange={onChange} />
          <Limit label="Branches" name="maxBranches" value={value} plan={plan} onChange={onChange} />
          {plan && <Input label={`Own price (${plan.currency})`} type="number" min={0} step="0.01" inputMode="decimal" placeholder={`${plan.price}`} help="Leave empty for the plan's price." value={value.limits.price ?? ''} onChange={(e) => set({ limits: { ...value.limits, price: e.target.value === '' ? undefined : Number(e.target.value) } })} />}
        </div>
        <OwnThemes value={value} plan={plan} onChange={onChange} />
      </FormSection>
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

/** The themes of its plan, or a choice of its own (a premium one as an extra, for example). */
function OwnThemes({ value, plan, onChange }: { value: Setup; plan?: Plan; onChange: (s: Setup) => void }) {
  const own = value.limits.themes;
  const put = (themes: string[] | null | undefined) => onChange({ ...value, limits: { ...value.limits, themes } });
  const planned = THEMES.filter((t) => !plan?.themes || plan.themes.includes(t.key));
  const kind = own === undefined ? 'plan' : own === null ? 'all' : 'own';
  return (
    <div className="space-y-4">
      <Select label="Themes" value={kind} onChange={(e) => put(e.target.value === 'plan' ? undefined : e.target.value === 'all' ? null : planned.map((t) => t.key))} help={kind === 'plan' && plan?.themes ? planned.map((t) => t.name).join(', ') : undefined}>
        <option value="plan">{plan?.themes ? `As in the plan (${planned.length} of ${THEMES.length})` : 'Every theme'}</option>
        {plan?.themes && <option value="all">Every theme</option>}
        <option value="own">Own choice</option>
      </Select>
      {own && <ThemeTicks value={own} onChange={put} />}
    </div>
  );
}

export function CatalogError({ error }: { error: string }) {
  return error ? <Notice>{error}</Notice> : <Skeleton className="h-96 w-full" />;
}
