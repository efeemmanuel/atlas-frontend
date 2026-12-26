'use client';
import { useRouter } from 'next/navigation';
import { FormPage, FormSection, Input, Select, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { number, useForm } from '@/lib/records';
import { PlanCard } from './plan-card';
import { Plan } from './types';
import { useWhoGetsIt } from './who-gets-it';

const BACK = { href: '/platform/plans', label: 'Plans' };
const CURRENCIES = ['NGN', 'GHS', 'KES', 'ZAR', 'XOF', 'USD', 'GBP', 'EUR'];

export function PlanForm({ plan, from }: { plan?: Plan; from?: Plan }) {
  const router = useRouter();
  const toast = useToast();
  const base = plan ?? from;
  const { f, bind, dirty } = useForm({
    name: plan?.name ?? (from ? `${from.name} copy` : ''),
    description: base?.description ?? '',
    price: `${base?.price ?? ''}`,
    currency: base?.currency ?? 'NGN',
    period: base?.period ?? ('monthly' as Plan['period']),
    maxUsers: `${base?.maxUsers ?? ''}`,
    maxBranches: `${base?.maxBranches ?? ''}`,
    maxQuestions: `${base?.maxQuestions ?? ''}`,
  });
  const body = { ...f, price: number(f.price) ?? 0, maxUsers: number(f.maxUsers), maxBranches: number(f.maxBranches), maxQuestions: number(f.maxQuestions) };
  const { save, busy, error, dialog } = useWhoGetsIt(`planId=${plan?.id}`, plan?.name ?? '');
  const submit = () =>
    save((applyTo) => (plan ? api(`/platform/plans/${plan.id}`, { method: 'PATCH', body: { ...body, applyTo } }) : api('/platform/plans', { method: 'POST', body })), () => {
      toast(`${f.name} saved.`);
      router.replace(BACK.href);
    });
  return (
    <FormPage back={BACK} title={plan ? `Edit ${plan.name}` : 'New plan'} onClose={() => router.push(BACK.href)} onSubmit={submit} submitLabel="Save plan" busy={busy} error={error} dirty={dirty || (!plan && !!from)} after={dialog} summary={<PlanCard plan={body} />}>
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
          <Input label="Most AI questions a month" type="number" min={1} step={1} inputMode="numeric" {...bind('maxQuestions')} placeholder="No limit" help="After that, Ask Atlas answers with the figures only." />
        </div>
      </FormSection>
    </FormPage>
  );
}
