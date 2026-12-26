/** Companies that sign up by themselves: who waits for a yes, and what a new one starts with. */
'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { usePlatform } from '@/components/platform/session';
import { CatalogError } from '@/components/platform/setup-fields';
import { Plan, useGet } from '@/components/platform/types';
import { Button, Confirm, DataTable, FormPage, FormSection, Input, Notice, Panel, Select, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { ago } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';

interface Settings { open: boolean; approveFirst: boolean; planId: string | null; maxQuestions: number | null }
interface Waiting { id: string; businessName: string; fullName: string; email: string; phone: string | null; confirmedAt: string }
const BACK = { href: '/platform/tenants', label: 'Businesses' };

export default function SignUpsPage() {
  const key = useRouter().bfcacheId;
  const settings = useGet<Settings>('/platform/sign-up/settings');
  const plans = useGet<Plan[]>('/platform/plans');
  const { can } = usePlatform();
  return settings.data && plans.data ? <>{can('businesses.create') && <WaitingList />}<Form key={key} s={settings.data} plans={plans.data} /></> : <CatalogError error={settings.error || plans.error} />;
}

function WaitingList() {
  const toast = useToast();
  const { data, error, reload } = useGet<Waiting[]>('/platform/sign-up/waiting');
  const [asked, setAsked] = useState<{ row: Waiting; yes: boolean } | null>(null);
  const save = useSave();
  const answer = () => save.run(async () => {
    const { row, yes } = asked!;
    await api(`/platform/sign-up/${row.id}/${yes ? 'approve' : 'decline'}`, { method: 'POST' });
    toast(yes ? `${row.businessName} is on Atlas. We emailed ${row.email}.` : `${row.businessName} was declined.`);
    setAsked(null);
    reload();
  });
  const ask = (row: Waiting, yes: boolean) => { save.setError(''); setAsked({ row, yes }); };
  if (data && !data.length && !asked) return null;
  return (
    <div className="mx-auto mb-5 max-w-4xl">
      <Panel pad={false} title="Waiting for a yes">
        {error && <div className="p-4"><Notice>{error}</Notice></div>}
        <DataTable
          rows={data}
          loading={!data && !error}
          rowKey={(r) => r.id}
          columns={[
            { key: 'business', header: 'Business', cell: (r) => <span className="font-medium">{r.businessName}</span> },
            { key: 'who', header: 'Who', cell: (r) => <span>{r.fullName}<span className="block text-xs text-muted">{[r.email, r.phone].filter(Boolean).join(' · ')}</span></span> },
            { key: 'when', header: 'Signed up', cell: (r) => ago(r.confirmedAt) },
            { key: 'do', header: '', align: 'right', cell: (r) => <span className="inline-flex gap-2"><Button size="sm" variant="ghost" onClick={() => ask(r, false)}>Decline</Button><Button size="sm" variant="secondary" onClick={() => ask(r, true)}>Approve</Button></span> },
          ]}
        />
      </Panel>
      <Confirm open={!!asked} onClose={() => setAsked(null)} onConfirm={answer} busy={save.busy} title={asked?.yes ? `Let ${asked.row.businessName} in?` : `Decline ${asked?.row.businessName}?`} confirmLabel={asked?.yes ? 'Approve' : 'Decline'}>
        <p>{asked?.yes ? 'Their free trial starts now, and they get an email that they can sign in.' : 'What they typed is deleted. They are not told, and can sign up again.'}</p>
        {save.error && <div className="mt-3"><Notice>{save.error}</Notice></div>}
      </Confirm>
    </div>
  );
}

function Form({ s, plans }: { s: Settings; plans: Plan[] }) {
  const router = useRouter();
  const toast = useToast();
  const { can } = usePlatform();
  const { f, set, bind, dirty } = useForm({ open: s.open, approveFirst: s.approveFirst, planId: s.planId ?? '', maxQuestions: s.maxQuestions === null ? '' : `${s.maxQuestions}` });
  const { busy, error, run } = useSave();
  const submit = () => run(async () => {
    await api('/platform/sign-up/settings', { method: 'PUT', body: { open: f.open, approveFirst: f.approveFirst, planId: f.planId || null, maxQuestions: f.maxQuestions ? Number(f.maxQuestions) : null } });
    toast('Sign-up settings saved.');
    router.push(BACK.href);
  });
  return (
    <FormPage back={BACK} title="Sign-ups" onClose={() => router.push(BACK.href)} onSubmit={submit} submitLabel="Save settings" busy={busy} error={error} dirty={dirty} readOnly={!can('businesses.setup')}>
      <FormSection title="Who can join" hint="From the Start free page.">
        <Switch label="Companies can sign up by themselves" help="Off: the page asks them to contact Atlas." checked={f.open} onChange={(open) => set({ open })} />
        <Switch label="Approve new companies first" help="They wait at the top of this page until somebody here says yes. Off: they start right after the code from their email." checked={f.approveFirst} onChange={(approveFirst) => set({ approveFirst })} />
      </FormSection>
      <FormSection title="What they start with" hint="How long the free trial lasts is under Billing settings. When it ends the team is told, and nothing locks.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Plan" {...bind('planId')} help="It can be changed for each business.">
            <option value="">No plan yet</option>
            {plans.filter((p) => p.status === 'active' || p.id === s.planId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
          {!f.planId && <Input label="AI questions a month" type="number" min={1} max={1000000} step={1} inputMode="numeric" {...bind('maxQuestions')} help="Without a plan. Empty for no limit." />}
        </div>
      </FormSection>
    </FormPage>
  );
}
