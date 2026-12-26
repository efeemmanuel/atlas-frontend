/** How one business is billed: when, extras and discounts, and where its bills go. */
'use client';
import { useParams, useRouter } from 'next/navigation';
import { Lines } from '@/components/billing/invoice-paper';
import { LinesEditor, plain, typed } from '@/components/billing/lines-editor';
import { AccountDetail, sums } from '@/components/billing/types';
import { CatalogError } from '@/components/platform/setup-fields';
import { priceOf, useGet } from '@/components/platform/types';
import { FormPage, FormSection, Input, Notice, Panel, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';

export default function TenantBillingPage() {
  const { id } = useParams<{ id: string }>();
  const key = useRouter().bfcacheId;
  const { data, error } = useGet<AccountDetail>(`/platform/billing/accounts/${id}`);
  return data ? <Form key={key} a={data} /> : <CatalogError error={error} />;
}

function Form({ a }: { a: AccountDetail }) {
  const router = useRouter();
  const toast = useToast();
  const back = { href: `/platform/tenants/${a.tenantId}?tab=billing`, label: a.tenant };
  const { f, set, bind, dirty } = useForm({ on: !!a.nextInvoiceOn, date: a.nextInvoiceOn ?? a.suggestedOn, extras: typed(a.extras), email: a.email ?? '', neverSuspend: a.neverSuspend });
  const { busy, error, run } = useSave();
  const lines = [...(a.plan && a.price ? [{ text: `${a.plan} plan`, amount: a.price }] : []), ...plain(f.extras)];
  const total = sums(lines, a.next.taxRate);
  const submit = () =>
    run(async () => {
      await api(`/platform/billing/accounts/${a.tenantId}`, { method: 'PUT', body: { nextInvoiceOn: f.on ? f.date : null, extras: plain(f.extras), email: f.email.trim() || null, neverSuspend: f.neverSuspend } });
      toast(f.on ? `${a.tenant}'s next invoice is on ${day(f.date)}.` : `${a.tenant} is not billed by itself.`);
      router.replace(back.href);
    });
  return (
    <FormPage
      back={back}
      title={`How ${a.tenant} is billed`}
      onClose={() => router.push(back.href)}
      onSubmit={submit}
      busy={busy}
      error={error}
      dirty={dirty}
      summary={<Panel title="Next invoice">{f.on ? <><p className="text-sm text-muted">{day(f.date)}, to pay within {a.daysToPay} {a.daysToPay === 1 ? 'day' : 'days'}</p><Lines lines={lines} {...total} taxName={a.next.taxName} taxRate={a.next.taxRate} currency={a.currency} /></> : <p className="text-sm text-muted">None. This business is not billed by itself.</p>}</Panel>}
    >
      <FormSection title="When" hint={a.plan ? `${a.plan}: ${priceOf(a) || 'no price'}. To change the plan or price, use Plan & limits.` : 'It has no plan, so only the extras below are billed.'}>
        <Switch label="Make invoices by itself" help={`Every ${a.period === 'yearly' ? 'year' : 'month'}, starting on the date you choose. Free until then.`} checked={f.on} onChange={(on) => set({ on })} />
        {f.on && <div className="sm:w-60"><Input label="Next invoice" type="date" required value={f.date} onChange={(e) => set({ date: e.target.value })} /></div>}
        {f.on && total.total <= 0 && <Notice tone="info">There is nothing to charge yet, so no invoice will be made until it has a price or an extra.</Notice>}
      </FormSection>
      <FormSection title="Extras and discounts" hint={`On every invoice, on top of the plan. For something once only, make an invoice for it instead. Use a minus for a discount.`}>
        <LinesEditor lines={f.extras} onChange={(extras) => set({ extras })} currency={a.currency} addLabel="Add an extra or discount" />
      </FormSection>
      <FormSection title="Bills and reminders">
        <Input label="Billing email" type="email" maxLength={254} {...bind('email')} placeholder={a.ownerEmail ?? 'No owner yet'} help="Leave empty to use the owner's email." />
        <Switch label="Never suspend it by itself" help="Even when the billing settings suspend businesses that don't pay." checked={f.neverSuspend} onChange={(neverSuspend) => set({ neverSuspend })} />
      </FormSection>
    </FormPage>
  );
}
