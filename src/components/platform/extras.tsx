/** Paid extras: what a plan asks for a feature, theme or 3D pack it doesn't include, and which of them one business has. */
'use client';
import { Checkbox, FormSection, Input } from '@/components/ui';
import { SCENE_PACKS, THEMES } from '@/lib/appearance';
import { exactMoney } from '@/lib/format';
import { Catalog, Feature, Model, Plan, Setup } from './types';

const PACKS = [['logistics', 'Logistics'], ['supply_chain', 'Supply chain'], ['analytics', 'Analytics']];
const groups = (features: Feature[], models: Model[]) => [
  { title: 'Sector packs', hint: 'The price when a business asks for another pack beside the one it has.', items: PACKS.map(([key, name]) => ({ key: `pack:${key}`, name })) },
  { title: 'Kinds of business', hint: 'The price when a business asks for another kind in a pack it has.', items: models.map((m) => ({ key: `kind:${m.key}`, name: m.name })) },
  { title: 'Features', hint: 'Asked when its sector packs and this plan don\'t already give it.', items: features.map((f) => ({ key: `feature:${f.key}`, name: f.name })) },
  { title: 'Themes', hint: '', items: THEMES.map((t) => ({ key: `theme:${t.key}`, name: t.name })) },
  { title: '3D packs', hint: '', items: SCENE_PACKS.map((t) => ({ key: `scene:${t.key}`, name: t.name })) },
];

export function ExtraPrices({ value, onChange, features, models, included, currency, period }: { value: Record<string, string>; onChange: (v: Record<string, string>) => void; features: Feature[]; models: Model[]; included: (key: string) => boolean; currency: string; period: Plan['period'] }) {
  return (
    <div className="space-y-6">
      {groups(features, models).map((g) => {
        const items = g.items.filter((i) => g.title === 'Features' || !included(i.key));
        return (
          <div key={g.title}>
            <h3 className="text-sm font-medium text-fg">{g.title}</h3>
            <p className="mb-3 mt-0.5 text-xs text-muted">{items.length ? g.hint || `${currency}, every ${period === 'yearly' ? 'year' : 'month'}.` : 'The plan includes all of them.'}</p>
            <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((i) => <Input key={i.key} label={i.name} type="number" min={0} step="0.01" inputMode="decimal" placeholder="Not offered" value={value[i.key] ?? ''} onChange={(e) => onChange({ ...value, [i.key]: e.target.value })} />)}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Ticks for the extras its plan offers and it doesn't have already, with what they add to the bill. */
export function ExtraTicks({ value, onChange, plan, catalog, had = [], prices = {} }: { value: Setup; onChange: (s: Setup) => void; plan: Plan; catalog: Catalog; had?: string[]; prices?: Record<string, number> }) {
  const extras = value.limits.extras ?? [];
  const inPacks = catalog.packs.filter((p) => value.packIds.includes(p.id)).flatMap((p) => p.features);
  const has = (key: string) => {
    const [kind, what] = key.split(':');
    // A pack is only charged for while it is chosen above.
    if (kind === 'pack') return !catalog.packs.some((p) => p.key === what && value.packIds.includes(p.id));
    if (kind === 'kind') return !value.models.includes(what);
    if (kind === 'feature') return value.features[what] === true || (inPacks.includes(what) && (!plan.features || plan.features.includes(what)));
    const name = kind === 'theme' ? 'themes' : 'scenePacks';
    const list = value.limits[name] !== undefined ? value.limits[name] : plan[name];
    return !list || list.includes(what);
  };
  const price = (key: string) => prices[key] ?? plan.addOns[key] ?? 0;
  const shown = groups(catalog.features, catalog.models).map((g) => ({ ...g, items: g.items.filter((i) => (i.key in plan.addOns || had.includes(i.key)) && !has(i.key)) })).filter((g) => g.items.length);
  if (!shown.length) return null;
  const every = plan.period === 'yearly' ? 'a year' : 'a month';
  const sum = shown.flatMap((g) => g.items).filter((i) => extras.includes(i.key)).reduce((n, i) => n + price(i.key), 0);
  const toggle = (key: string, on: boolean) => {
    const limits = { ...value.limits, extras: on ? [...extras, key] : extras.filter((k) => k !== key) };
    if (!limits.extras.length) delete (limits as Setup['limits']).extras;
    onChange({ ...value, limits });
  };
  return (
    <FormSection title="Paid extras" hint="On top of the plan. They go on its next invoices by themselves.">
      {shown.map((g) => (
        <div key={g.title}>
          <h3 className="mb-3 text-sm font-medium text-fg">{g.title}</h3>
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {g.items.map((i) => <Checkbox key={i.key} label={i.name} help={price(i.key) ? `${exactMoney(price(i.key), plan.currency)} ${every}` : 'Free'} checked={extras.includes(i.key)} onChange={(e) => toggle(i.key, e.target.checked)} />)}
          </div>
        </div>
      ))}
      <p aria-live="polite" className="text-sm text-muted">Extras add <b className="font-semibold tabular-nums text-fg">{exactMoney(sum, plan.currency)}</b> {every}.</p>
    </FormSection>
  );
}
