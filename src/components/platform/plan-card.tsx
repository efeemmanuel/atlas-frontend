/** A plan as a card: its price, limits and what it allows. */
import { Box, Building2, Layers, Palette, PlusCircle, Users } from 'lucide-react';
import { ReactNode } from 'react';
import { SCENE_PACKS, THEMES } from '@/lib/appearance';
import { exactMoney, num } from '@/lib/format';
import { businesses, Feature, Plan } from './types';

export function PlanCard({ plan, features, menu }: { plan: Omit<Plan, 'id' | 'tenants' | 'status'> & Partial<Pick<Plan, 'tenants' | 'status'>>; features: Feature[]; menu?: ReactNode }) {
  const upTo = (n: number | null, one: string, many: string) => (n === null ? `No limit on ${many}` : `Up to ${num(n)} ${n === 1 ? one : many}`);
  const lines = [
    [Users, upTo(plan.maxUsers, 'person', 'people')],
    [Building2, upTo(plan.maxBranches, 'branch', 'branches')],
    [Layers, plan.features ? `${plan.features.length} of ${features.length} features` : 'Every feature'],
    [Palette, plan.themes ? THEMES.filter((t) => plan.themes!.includes(t.key)).map((t) => t.name).join(', ') || 'No theme yet' : 'Every theme'],
    [Box, plan.scenePacks ? `3D: ${SCENE_PACKS.filter((t) => plan.scenePacks!.includes(t.key)).map((t) => t.name).join(', ') || 'none yet'}` : 'Every 3D pack'],
    ...(Object.keys(plan.addOns).length ? [[PlusCircle, `${Object.keys(plan.addOns).length} paid ${Object.keys(plan.addOns).length === 1 ? 'extra' : 'extras'} on offer`] as const] : []),
  ] as const;
  return (
    <article aria-label={plan.name} className={`panel rise relative flex flex-col p-5 ${plan.status === 'retired' ? 'opacity-70' : ''}`}>
      <h3 className="pr-10 text-base font-semibold tracking-tight text-fg">{plan.name || 'New plan'}</h3>
      <p className="mt-1 min-h-5 text-sm text-muted">{plan.description}</p>
      <p className="mt-4 text-2xl font-semibold tracking-tight tabular-nums text-fg">{plan.price ? exactMoney(plan.price, plan.currency) : 'Free'}{!!plan.price && <span className="text-sm font-normal text-muted"> a {plan.period === 'yearly' ? 'year' : 'month'}</span>}</p>
      <ul className="mt-4 space-y-2.5 border-t border-line pt-4 text-sm text-fg">
        {lines.map(([I, text]) => <li key={text} className="flex items-center gap-2.5"><I aria-hidden className="h-4 w-4 shrink-0 text-muted" />{text}</li>)}
      </ul>
      {plan.tenants !== undefined && <p className="mt-auto pt-4 text-xs text-muted">{plan.tenants ? `Used by ${businesses(plan.tenants)}` : 'Not used yet'}</p>}
      {menu && <div className="absolute right-3 top-3">{menu}</div>}
    </article>
  );
}
