/** What one business has from Atlas: its plan, and limits or a price of its own. */
'use client';
import { FormSection, Input, Notice, Select, Skeleton } from '@/components/ui';
import { Plan, priceOf, Setup } from './types';

export function SetupFields({ value, onChange, plans: all, had }: {
  value: Setup;
  onChange: (s: Setup) => void;
  plans: Plan[];
  /** What it had before this form: a retired plan stays in the choices only then. */
  had?: Setup;
}) {
  const plans = all.filter((p) => p.status === 'active' || had?.planId === p.id);
  const plan = plans.find((p) => p.id === value.planId);
  return (
    <FormSection title="Plan" hint="The price, and how many people, branches and AI questions it may have.">
      {plans.length ? (
        <Select label="Plan" value={value.planId ?? ''} onChange={(e) => onChange({ ...value, planId: e.target.value || null })} help={plan ? plan.description : 'Without a plan there is no price and no limit.'}>
          <option value="">No plan</option>
          {plans.map((p) => <option key={p.id} value={p.id}>{p.name} ({priceOf(p)}){p.status === 'retired' ? ', retired' : ''}</option>)}
        </Select>
      ) : <p className="text-sm text-muted">There are no plans yet. You can make them under Plans and give this business one later.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Limit label="People" name="maxUsers" value={value} plan={plan} onChange={onChange} />
        <Limit label="Branches" name="maxBranches" value={value} plan={plan} onChange={onChange} />
        <Limit label="AI questions a month" name="maxQuestions" value={value} plan={plan} onChange={onChange} />
        {plan && <Input label={`Own price (${plan.currency})`} type="number" min={0} step="0.01" inputMode="decimal" placeholder={`${plan.price}`} help="Leave empty for the plan's price." value={value.limits.price ?? ''} onChange={(e) => onChange({ ...value, limits: { ...value.limits, price: e.target.value === '' ? undefined : Number(e.target.value) } })} />}
      </div>
    </FormSection>
  );
}

/** As the plan says, no limit, or a number of its own. */
function Limit({ label, name, value, plan, onChange }: { label: string; name: 'maxUsers' | 'maxBranches' | 'maxQuestions'; value: Setup; plan?: Plan; onChange: (s: Setup) => void }) {
  const own = value.limits[name];
  const kind = own === undefined ? 'plan' : own === null ? 'none' : 'own';
  const put = (v: number | null | undefined) => onChange({ ...value, limits: { ...value.limits, [name]: v } });
  const planned = plan?.[name] ?? null;
  return (
    <div className="space-y-2">
      <Select label={label} value={kind} onChange={(e) => put(e.target.value === 'plan' ? undefined : e.target.value === 'none' ? null : (planned ?? (name === 'maxQuestions' ? 200 : 10)))}>
        <option value="plan">{plan ? `As in the plan (${planned ?? 'no limit'})` : 'No limit'}</option>
        {plan && <option value="none">No limit</option>}
        <option value="own">Own limit</option>
      </Select>
      {kind === 'own' && <Input aria-label={`Most ${label.startsWith('AI') ? label : label.toLowerCase()}`} type="number" min={1} step={1} required value={Number.isNaN(own) ? '' : own!} onChange={(e) => put(e.target.value === '' ? NaN : Number(e.target.value))} />}
    </div>
  );
}

export function CatalogError({ error }: { error: string }) {
  return error ? <Notice>{error}</Notice> : <Skeleton className="h-96 w-full" />;
}
