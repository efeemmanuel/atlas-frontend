/**
 * What one business gets: its packs, what kind of business it is, and its plan. With a business model its features are ticked here; without one the packs decide them.
 * The API works out the features after every change, so what is shown here is what will be saved.
 */
'use client';
import { useEffect, useState } from 'react';
import { SceneTicks } from '@/components/three/scene-choice';
import { ThemeTicks } from '@/components/theme-choice';
import { Button, Checkbox, FormSection, Input, Notice, Select, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { SCENE_PACKS, THEMES } from '@/lib/appearance';
import { useDebounced } from '@/lib/records';
import { ExtraTicks } from './extras';
import { Flow } from './flow';
import { PackCard } from './pack-card';
import { Catalog, Model, Plan, priceOf, Resolved, Setup } from './types';

/** The features a setup gives, kept up to date. The last answer stays while the next one loads. */
export function usePreview(setup: Setup) {
  const wanted = JSON.stringify({ packIds: setup.packIds, models: setup.models, planId: setup.planId, features: setup.features, limits: { extras: setup.limits.extras ?? [] } });
  const body = useDebounced(wanted, 150);
  const [of, setOf] = useState('');
  const [features, setFeatures] = useState<Resolved[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    api<Resolved[]>('/platform/preview', { method: 'POST', body: JSON.parse(body) }).then(
      (r) => { if (current) { setFeatures(r); setOf(body); setError(''); } },
      (e) => current && setError(e.message),
    );
    return () => {
      current = false;
    };
  }, [body]);
  return { features, fresh: of === wanted, error };
}

/** What the business will have, beside the form. */
export function SetupSummary({ features, setup, catalog }: { features?: Resolved[]; setup: Setup; catalog: Catalog }) {
  const on = features?.filter((f) => f.on) ?? [];
  const held = features?.filter((f) => f.why === 'plan') ?? [];
  const plan = catalog.plans.find((p) => p.id === setup.planId);
  const models = catalog.models.filter((m) => setup.models.includes(m.key));
  return (
    <section className="panel p-5">
      <h2 className="text-[15px] font-semibold tracking-tight text-fg">What they get</h2>
      <p className="mt-1 text-sm text-muted">{catalog.packs.filter((p) => setup.packIds.includes(p.id)).map((p) => p.name).join(' + ') || 'No pack chosen'}{models.map((m) => ` · ${m.name}`)}{plan && ` · ${plan.name}`}</p>
      <p aria-live="polite" className="mt-4 text-2xl font-semibold tabular-nums text-fg">{on.length} <span className="text-sm font-normal text-muted">{on.length === 1 ? 'feature' : 'features'}</span></p>
      <ul className="mt-3 flex flex-wrap gap-1.5">{on.map((f) => <li key={f.key} className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-fg">{f.name}</li>)}</ul>
      {held.length > 0 && <p className="mt-3 text-xs text-muted">Not in this plan: {held.map((f) => f.name).join(', ')}.</p>}
    </section>
  );
}

/** Its kinds of business as one list, so a feature two of them use is ticked once. */
function together(models: Model[]) {
  const always = [...new Set(models.flatMap((m) => m.always))];
  const features = new Map<string, Model['features'][number]>();
  for (const f of models.flatMap((m) => m.features)) if (!always.includes(f.key)) features.set(f.key, { ...(features.get(f.key) ?? f), on: f.on || !!features.get(f.key)?.on });
  return { always, features: [...features.values()] };
}

/** Analytics is an add-on: alone it has nothing to look at. The API refuses it too. */
export const onlyAnalytics = (catalog: Catalog, setup: Setup) => setup.packIds.length > 0 && setup.packIds.every((id) => catalog.packs.find((p) => p.id === id)?.key === 'analytics');

/** The first pack whose kind of business is still to be chosen. */
export const kindMissing = (catalog: Catalog, setup: Setup) => {
  const kinds = (p: Catalog['packs'][number]) => catalog.models.filter((m) => m.pack === p.key);
  return catalog.packs.find((p) => setup.packIds.includes(p.id) && kinds(p).length > 0 && !kinds(p).some((m) => setup.models.includes(m.key)));
};

export function SetupFields({ value, onChange, catalog, preview, had, prices }: {
  value: Setup;
  preview: ReturnType<typeof usePreview>;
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
  const models = catalog.models.filter((m) => value.models.includes(m.key));
  /** Another kind of business: the ticks that still mean something stay. */
  const kinds = (keys: string[]) => {
    const left = together(catalog.models.filter((m) => keys.includes(m.key))).features.map((f) => f.key);
    // What is paid for a kind goes with it.
    const { extras = [], ...limits } = value.limits;
    const kept = extras.filter((k) => !k.startsWith('kind:') || keys.includes(k.slice(5)));
    return { models: keys, limits: kept.length ? { ...limits, extras: kept } : limits, features: Object.fromEntries(Object.entries(value.features).filter(([k]) => left.includes(k))) };
  };
  const toggle = (id: string) => {
    const pack = packs.find((p) => p.id === id)!;
    if (!value.packIds.includes(id)) return set({ packIds: [...value.packIds, id] });
    // Its kind of business goes with the pack, and what is paid for it.
    const gone = models.filter((m) => m.pack === pack.key).map((m) => m.key);
    const left = kinds(value.models.filter((k) => !gone.includes(k)));
    const { extras = [], ...limits }: Setup['limits'] = left.limits;
    const kept = extras.filter((k) => k !== `pack:${pack.key}`);
    set({ packIds: value.packIds.filter((x) => x !== id), limits: kept.length ? { ...limits, extras: kept } : limits, ...(gone.length > 0 && { models: left.models, features: left.features }) });
  };
  const withKinds = packs.filter((p) => value.packIds.includes(p.id) && catalog.models.some((m) => m.pack === p.key));
  // Another plan has its own list of extras: what it doesn't offer goes.
  const changePlan = (planId: string | null) => {
    const offered = plans.find((p) => p.id === planId)?.addOns ?? {};
    const { extras = [], ...limits } = value.limits;
    const kept = extras.filter((k) => k in offered || (planId === had?.planId && had?.limits.extras?.includes(k)));
    set({ planId, limits: kept.length ? { ...limits, extras: kept } : limits });
  };
  const own = models.length ? [] : catalog.features.filter((f) => f.key in value.features);

  return (
    <>
      <FormSection title="Sector packs" hint="Logistics, Supply chain, or both. Analytics goes on top of either. To change what a pack holds, edit it under Sector packs.">
        <div role="group" aria-label="Sector packs" className="grid gap-4 sm:grid-cols-2">
          {packs.map((p, i) => <PackCard key={p.id} pack={p} index={i} features={catalog.features} kinds={catalog.models.filter((m) => m.pack === p.key).map((m) => m.name)} selected={value.packIds.includes(p.id)} onToggle={() => toggle(p.id)} />)}
        </div>
        {own.length > 0 && (
          <Notice tone="info" title="This business doesn't match its packs">
            <p>It kept its own settings for {own.map((f) => f.name).join(', ')}, from when a pack changed for new businesses only or from before packs.</p>
            <div className="mt-2"><Button size="sm" variant="secondary" onClick={() => set({ features: {} })}>Use its packs only</Button></div>
          </Notice>
        )}
      </FormSection>

      {withKinds.map((p) => {
        const of = catalog.models.filter((m) => m.pack === p.key);
        return (
          <FormSection key={p.id} title={`${p.name}: kind of business`} hint="Tick one, or more when it does both. Atlas then shows only what that business needs.">
            <div role="group" aria-label={`${p.name}: kind of business`} className="grid gap-3 sm:grid-cols-2">
              {of.map((m) => {
                const on = value.models.includes(m.key);
                return <div key={m.key} className={`rounded-ctl border p-4 ${on ? 'border-brand bg-brand-soft' : 'border-edge'}`}><Checkbox label={m.name} help={m.description} checked={on} onChange={() => set(kinds(on ? value.models.filter((k) => k !== m.key) : [...value.models, m.key]))} /><div className="pl-7"><Flow of={m} /></div></div>;
              })}
            </div>
          </FormSection>
        );
      })}
      {models.length > 0 && <ModelTicks models={models} value={value} onChange={onChange} catalog={catalog} features={preview.fresh ? preview.features : undefined} plan={plan} />}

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

/** The features of its kind of business, to tick and untick, and what each choice means for the others. */
function ModelTicks({ models, value, onChange, catalog, features, plan }: { models: Model[]; value: Setup; onChange: (s: Setup) => void; catalog: Catalog; /** Only while they belong to these ticks. */ features?: Resolved[]; plan?: Plan }) {
  const model = together(models);
  // A pack beside it without a kind of business comes whole: its features are not for ticking here.
  const whole = catalog.packs.filter((p) => value.packIds.includes(p.id) && !models.some((m) => m.pack === p.key)).flatMap((p) => p.features);
  const of = (key: string) => catalog.features.find((f) => f.key === key);
  const nameOf = (key: string) => of(key)?.name ?? key;
  const needs = (key: string): string[] => (of(key)?.requires ?? []).flatMap((r) => [r, ...needs(r)]);
  const isOn = (key: string) => features?.find((f) => f.key === key);
  // Given to this business earlier, though its kind doesn't usually have it.
  const others = catalog.features.filter((f) => value.features[f.key] && !model.features.some((m) => m.key === f.key) && !model.always.includes(f.key) && !whole.includes(f.key));
  // Each kind's own first, then what any kind can have.
  const groups = [...models.map((m) => ({ name: `Only for ${m.name}`, keys: m.features.filter((f) => !f.shared).map((f) => f.key) })), { name: 'For any kind of business', keys: model.features.filter((f) => f.shared).map((f) => f.key) }]
    .map((g) => ({ name: g.name, features: model.features.filter((f) => g.keys.includes(f.key)) })).filter((g) => g.features.length);
  const tick = (key: string, usual: boolean, on: boolean) => {
    const rest = { ...value.features };
    delete rest[key];
    onChange({ ...value, features: on === usual ? rest : { ...rest, [key]: on } });
  };
  const note = (key: string, ticked: boolean, without?: string) => {
    const now = isOn(key);
    if (!ticked) {
      const gone = catalog.features.filter((f) => isOn(f.key)?.why === 'needs' && needs(f.key).includes(key)).map((f) => f.name);
      return gone.length ? `${gone.join(' and ')} ${gone.length === 1 ? 'goes' : 'go'} off with it. ${without ?? ''}` : without;
    }
    if (now?.why === 'plan') return `Not in the ${plan?.name} plan, so they don't get it. Choose another plan, or add it as an extra.`;
    const missing = now?.why === 'needs' && of(key)?.requires.find((r) => !isOn(r)?.on);
    if (missing) return `Off for now, because it needs ${nameOf(missing)}.`;
    if (value.features[key] && plan?.features && !plan.features.includes(key) && !value.limits.extras?.includes(`feature:${key}`)) return `Not in the ${plan.name} plan: they get it at no extra price.`;
  };
  return (
    <FormSection title="What they use" hint="Tick what this one needs. Nothing is deleted when something is unticked later.">
      <p className="text-sm text-muted">Always there: <span className="text-fg">{model.always.map(nameOf).join(', ')}</span>.</p>
      {groups.map((g) => (
        <div key={g.name} className="space-y-4">
          <h3 className="text-sm font-semibold text-fg">{g.name}</h3>
          <div role="group" aria-label={g.name} className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {g.features.map((f) => {
              const ticked = value.features[f.key] ?? f.on;
              return <Checkbox key={f.key} label={nameOf(f.key)} help={f.about} note={note(f.key, ticked, f.without)} checked={ticked} onChange={(e) => tick(f.key, f.on, e.target.checked)} />;
            })}
          </div>
        </div>
      ))}
      <div role="group" aria-label="Added for this business" className="grid gap-x-6 gap-y-4 empty:hidden sm:grid-cols-2">
        {others.map((f) => <Checkbox key={f.key} label={f.name} help="Added for this business." checked onChange={() => tick(f.key, false, false)} />)}
      </div>
    </FormSection>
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
