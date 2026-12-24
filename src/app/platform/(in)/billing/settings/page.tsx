/** Billing settings: who is paid and how, tax, reminders, and what happens when a bill stays unpaid. */
'use client';
import { useRouter } from 'next/navigation';
import { BillingSettings } from '@/components/platform/invoice-form';
import { usePlatform } from '@/components/platform/session';
import { CatalogError } from '@/components/platform/setup-fields';
import { useGet } from '@/components/platform/types';
import { FormPage, FormSection, Input, ListSelect, Select, Switch, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useForm, useSave } from '@/lib/records';

const BACK = { href: '/platform/billing', label: 'Billing' };
const CURRENCIES = ['NGN', 'GHS', 'KES', 'ZAR', 'XOF', 'USD', 'GBP', 'EUR'];
const ZONES = Intl.supportedValuesOf('timeZone').map((z) => ({ id: z, label: z.replace(/_/g, ' ') }));

export default function BillingSettingsPage() {
  const key = useRouter().bfcacheId;
  const { data, error } = useGet<BillingSettings>('/platform/billing/settings');
  return data ? <Form key={key} s={data} /> : <CatalogError error={error} />;
}

function Form({ s }: { s: BillingSettings }) {
  const router = useRouter();
  const toast = useToast();
  const { can } = usePlatform();
  const n = (v: number) => `${v}`;
  const { f, set, bind, dirty } = useForm({
    name: s.name, address: s.address, email: s.email, phone: s.phone, bankName: s.bankName, accountName: s.accountName, accountNumber: s.accountNumber, instructions: s.instructions,
    prefix: s.prefix, currency: s.currency, timezone: s.timezone, taxName: s.taxName, taxRate: n(s.taxRate), daysToPay: n(s.daysToPay), trialDays: n(s.trialDays),
    emailInvoices: s.emailInvoices, remindBefore: n(s.remindBefore), remindEvery: n(s.remindEvery), suspend: s.suspendAfter !== null, suspendAfter: n(s.suspendAfter ?? 14),
  });
  const { busy, error, run } = useSave();
  const submit = () =>
    run(async () => {
      const { suspend, ...rest } = f;
      await api('/platform/billing/settings', { method: 'PUT', body: { ...rest, taxRate: Number(f.taxRate), daysToPay: Number(f.daysToPay), trialDays: Number(f.trialDays), remindBefore: Number(f.remindBefore), remindEvery: Number(f.remindEvery), suspendAfter: suspend ? Number(f.suspendAfter) : null } });
      toast('Billing settings saved.');
      router.push(BACK.href);
    });
  const whole = { type: 'number', min: 0, step: 1, required: true, inputMode: 'numeric' } as const;
  return (
    <FormPage back={BACK} title="Billing settings" onClose={() => router.push(BACK.href)} onSubmit={submit} submitLabel="Save settings" busy={busy} error={error} dirty={dirty} readOnly={!can('billing.manage')}>
      <FormSection title="Who businesses pay" hint="Printed at the top of every invoice.">
        <Input label="Name" required minLength={2} maxLength={150} {...bind('name')} />
        <Input label="Address" maxLength={300} {...bind('address')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Email" type="email" maxLength={254} {...bind('email')} />
          <Input label="Phone" type="tel" maxLength={40} {...bind('phone')} />
        </div>
      </FormSection>
      <FormSection title="Where they pay" hint="Shown on open invoices and in every bill email. Changing it is recorded.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Bank" maxLength={100} {...bind('bankName')} />
          <Input label="Account name" maxLength={150} {...bind('accountName')} />
          <Input label="Account number" maxLength={40} inputMode="numeric" {...bind('accountNumber')} />
        </div>
        <Textarea label="Anything else about paying" rows={2} maxLength={1000} {...bind('instructions')} placeholder="e.g. Use the invoice number as the reference." />
      </FormSection>
      <FormSection title="Invoices" hint="Changes apply to new invoices only.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Numbers start with" required pattern="[A-Z]{2,6}" title="2 to 6 capital letters" maxLength={6} value={f.prefix} onChange={(e) => set({ prefix: e.target.value.toUpperCase() })} help={`${f.prefix || 'INV'}-00001`} />
          <Input label="Tax name" maxLength={30} {...bind('taxName')} />
          <Input label="Tax (%)" type="number" required min={0} max={100} step="0.01" inputMode="decimal" {...bind('taxRate')} help="0 for none" />
          <Input label="Days to pay" {...whole} max={365} {...bind('daysToPay')} help="After the invoice is made" />
          <Input label="Free days for a new business" {...whole} max={365} {...bind('trialDays')} help="Suggested before the first invoice" />
          <Select label="Usual currency" {...bind('currency')} help="A plan's own currency comes first">{[...new Set([f.currency, ...CURRENCIES])].map((c) => <option key={c}>{c}</option>)}</Select>
        </div>
        <ListSelect label="Time zone" required value={f.timezone} onChange={(timezone) => set({ timezone })} options={ZONES} help="Decides when a due date has passed." />
      </FormSection>
      <FormSection title="Emails" hint="They go to a business's billing email, or its owner. They stop once a business says it has paid.">
        <Switch label="Email new invoices" help="As soon as Atlas makes one by itself." checked={f.emailInvoices} onChange={(emailInvoices) => set({ emailInvoices })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Remind this many days before" {...whole} max={60} {...bind('remindBefore')} help="0 for no reminder" />
          <Input label="When overdue, remind every (days)" {...whole} max={60} {...bind('remindEvery')} help="0 for no reminders" />
        </div>
      </FormSection>
      <FormSection title="When a bill stays unpaid">
        <Switch label="Suspend the business by itself" help="Everyone there is locked out and nothing is deleted. It opens again as soon as the payment is recorded. Off: someone on the team decides." checked={f.suspend} onChange={(suspend) => set({ suspend })} />
        {f.suspend && <div className="sm:w-72"><Input label="Days after the due date" {...whole} max={365} {...bind('suspendAfter')} help="You can leave a business out of this on its own billing page." /></div>}
      </FormSection>
    </FormPage>
  );
}
