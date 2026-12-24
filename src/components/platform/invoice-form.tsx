/** An invoice made by hand, or changes to one nobody has paid on. Once something was paid, only its due date and note can change. */
'use client';
import { useRouter } from 'next/navigation';
import { Lines } from '@/components/billing/invoice-paper';
import { LinesEditor, newLine, plain, typed } from '@/components/billing/lines-editor';
import { Account, Invoice, sums } from '@/components/billing/types';
import { Checkbox, FormPage, FormSection, Input, Option, Panel, SearchSelect, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { todayIn } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';
import { useGet } from './types';

const BACK = { href: '/platform/billing', label: 'Billing' };
export interface BillingSettings {
  name: string; address: string; email: string; phone: string; bankName: string; accountName: string; accountNumber: string; instructions: string; prefix: string; currency: string; timezone: string;
  taxName: string; taxRate: number; daysToPay: number; trialDays: number; emailInvoices: boolean; remindBefore: number; remindEvery: number; suspendAfter: number | null;
}
const later = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
interface Who extends Option { currency: string }
const toWho = (a: Pick<Account, 'tenantId' | 'tenant' | 'plan' | 'currency'>): Who => ({ id: a.tenantId, label: a.tenant, note: a.plan ?? 'No plan', currency: a.currency });

export function InvoiceForm({ invoice: i, account }: { invoice?: Invoice; account?: Account }) {
  const router = useRouter();
  const toast = useToast();
  const s = useGet<BillingSettings>('/platform/billing/settings').data;
  const { f, set, bind, dirty } = useForm({ who: account ? toWho(account) : (null as Who | null), lines: i ? typed(i.lines) : [newLine()], dueOn: i?.dueOn ?? '', note: i?.note ?? '', send: true });
  const { busy, error, setError, run } = useSave();
  const today = todayIn(s?.timezone);
  const dueOn = f.dueOn || (s ? later(today, s.daysToPay) : '');
  const currency = i?.currency ?? f.who?.currency ?? s?.currency ?? 'NGN';
  const tax = i ?? s;
  const part = !!i?.paid;
  const back = i ? { href: `/platform/billing/${i.id}`, label: i.number } : BACK;
  const submit = () => {
    if (!i && !f.who) return setError('Choose the business.');
    run(async () => {
      const body = { lines: plain(f.lines), dueOn, note: f.note };
      const saved = i ? await api(`/platform/billing/invoices/${i.id}`, { method: 'PUT', body }) : await api('/platform/billing/invoices', { method: 'POST', body: { ...body, tenantId: f.who!.id, send: f.send } });
      // An invoice that could not be emailed is still made; say so.
      if (!i && f.send && !saved.emailed) toast(`${saved.number} is made, but the email could not be sent.`, 'warn');
      else toast(i ? `${saved.number} is changed.` : f.send ? `${saved.number} went to ${saved.emailed}.` : `${saved.number} is made.`);
      router.replace(`/platform/billing/${saved.id}`);
    });
  };
  return (
    <FormPage
      back={back}
      title={i ? `Change ${i.number}` : 'New invoice'}
      onClose={() => router.push(back.href)}
      onSubmit={submit}
      submitLabel={i ? 'Save' : f.send ? 'Make and send' : 'Make invoice'}
      busy={busy}
      error={error}
      dirty={dirty}
      summary={<Panel title="It comes to"><Lines lines={plain(f.lines)} {...sums(plain(f.lines), tax?.taxRate ?? 0)} taxName={tax?.taxName ?? ''} taxRate={tax?.taxRate ?? 0} currency={currency} paid={i?.paid} /></Panel>}
    >
      {!i && (
        <FormSection title="Who it is for" hint="Plans are billed by themselves. Use this for anything else, like training or a one-time fee.">
          <SearchSelect<Who> label="Business" required placeholder="Search businesses" value={f.who} onChange={(who) => { setError(''); set({ who }); }} url={(q) => `/platform/billing/accounts?q=${q}`} toOption={toWho} />
        </FormSection>
      )}
      <FormSection title="What it is for" hint={part ? 'Something was already paid on it, so the lines stay as they are.' : 'Use a minus for a discount.'}>
        <LinesEditor lines={f.lines} onChange={(lines) => set({ lines })} currency={currency} keepOne disabled={part} />
      </FormSection>
      <FormSection title="Paying">
        <div className="sm:w-60"><Input label="Pay by" type="date" required min={i?.issuedOn ?? today} value={dueOn} onChange={(e) => set({ dueOn: e.target.value })} /></div>
        <Textarea label="Note on the invoice (optional)" rows={2} maxLength={1000} {...bind('note')} />
        {!i && <Checkbox label="Email it to them now" checked={f.send} onChange={(e) => set({ send: e.target.checked })} />}
      </FormSection>
    </FormPage>
  );
}
