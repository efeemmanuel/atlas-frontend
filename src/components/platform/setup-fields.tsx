/**
 * What one business gets: its packs (any number), its plan, and changes only for it.
 * The API works out the features after every change, so what is shown here is what will be saved.
 */
'use client';
import { RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FormSection, Input, Notice, Select, Skeleton, Switch } from '@/components/ui';
import { api } from '@/lib/api';
import { useDebounced } from '@/lib/records';
import { PackCard } from './pack-card';
import { Catalog, Plan, priceOf, Resolved, Setup } from './types';

const WHY: Record<Resolved['why'], string> = {
  pack: 'From its packs',
  added: 'Added for this business',
  needed: 'Needed by another feature',
  removed: 'Switched off for this business',
  plan: 'In its packs, but not in the plan',
  needs: 'Something it needs is switched off',
  none: '',
};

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
  const plan = catalog.plans.find((p) => p.id === setup.planId);
  return (
    <section className="panel p-5">
      <h2 className="text-[15px] font-semibold tracking-tight text-fg">What they get</h2>
      <p className="mt-1 text-sm text-muted">{catalog.packs.filter((p) => setup.packIds.includes(p.id)).map((p) => p.name).join(' + ') || 'No pack chosen'}{plan && ` · ${plan.name}`}</p>
      <p aria-live="polite" className="mt-4 text-2xl font-semibold tabular-nums text-fg">{on.length} <span className="text-sm font-normal text-muted">{on.length === 1 ? 'feature' : 'features'}</span></p>
      <ul className="mt-3 flex flex-wrap gap-1.5">{on.map((f) => <li key={f.key} className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-fg">{f.name}</li>)}</ul>
    </section>
  );
}

export function SetupFields({ value, onChange, catalog, features, had }: {
  value: Setup;
  onChange: (s: Setup) => void;
  catalog: Catalog;
  features?: Resolved[];
  /** What it had before this form: a retired pack or plan stays in the choices only then. */
  had?: Setup;
}) {
  const set = (c: Partial<Setup>) => onChange({ ...value, ...c });
  const packs = catalog.packs.filter((p) => p.status === 'active' || had?.packIds.includes(p.id));
  const plans = catalog.plans.filter((p) => p.status === 'active' || had?.planId === p.id);
  const plan = plans.find((p) => p.id === value.planId);
  const toggle = (id: string) => set({ packIds: value.packIds.includes(id) ? value.packIds.filter((x) => x !== id) : [...value.packIds, id] });
  const reset = (key: string) => set({ features: Object.fromEntries(Object.entries(value.features).filter(([k]) => k !== key)) });

  return (
    <>
      <FormSection title="Sector packs" hint="Choose one or more. Their features are put together, and one in both counts once.">
        <div role="group" aria-label="Sector packs" className="grid gap-4 sm:grid-cols-2">
          {packs.map((p, i) => <PackCard key={p.id} pack={p} index={i} features={catalog.features} selected={value.packIds.includes(p.id)} onToggle={() => toggle(p.id)} />)}
        </div>
      </FormSection>

      <FormSection title="Plan" hint="The price, the limits, and which features may be used.">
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
      </FormSection>

      <FormSection title="Features" hint="Change any of them for this business only. That always wins over its packs and plan.">
        {!features ? <Skeleton className="h-64 w-full" /> : (
          <ul className="divide-y divide-line">
            {features.map((f) => (
              <li key={f.key} className="py-3">
                <Switch label={f.name} help={WHY[f.why] || undefined} checked={f.on} onChange={(on) => set({ features: { ...value.features, [f.key]: on } })} />
                {f.key in value.features && <button type="button" onClick={() => reset(f.key)} className="mt-1 inline-flex items-center gap-1 rounded text-xs font-medium text-fg underline decoration-brand decoration-2 underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-brand"><RotateCcw aria-hidden className="h-3 w-3" /> Undo this change<span className="sr-only"> to {f.name}</span></button>}
              </li>
            ))}
          </ul>
        )}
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

export function CatalogError({ error }: { error: string }) {
  return error ? <Notice>{error}</Notice> : <Skeleton className="h-96 w-full" />;
}
