/** What goes on every invoice: tax, how long customers have, and where they pay. */
'use client';
import { Button, FormSection, Input, Notice, Panel, Skeleton, Textarea, useToast } from '@/components/ui';
import { useGet } from '@/components/platform/types';
import { api } from '@/lib/api';
import { useForm, useSave } from '@/lib/records';

interface Rules { taxName: string; taxRate: number; daysToPay: number; bankName: string; accountName: string; accountNumber: string; instructions: string }

export function InvoiceSettings({ readOnly }: { readOnly: boolean }) {
  const { data, error, set } = useGet<Rules>('/invoice-settings');
  if (error) return <Notice>{error}</Notice>;
  return data ? <Form key={JSON.stringify(data)} rules={data} readOnly={readOnly} onSaved={set} /> : <Skeleton className="h-64 w-full" />;
}

function Form({ rules: r, readOnly, onSaved }: { rules: Rules; readOnly: boolean; onSaved: (r: Rules) => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { f, bind, dirty } = useForm({ taxName: r.taxName, taxRate: `${r.taxRate}`, daysToPay: `${r.daysToPay}`, bankName: r.bankName, accountName: r.accountName, accountNumber: r.accountNumber, instructions: r.instructions });
  const save = () => run(async () => {
    onSaved(await api('/invoice-settings', { method: 'PATCH', body: { ...f, taxRate: Number(f.taxRate), daysToPay: Number(f.daysToPay) } }));
    toast('Invoice settings saved.');
  });
  return (
    <Panel>
      <form onSubmit={(e) => { e.preventDefault(); if (!busy) save(); }}>
        <fieldset disabled={readOnly} className="min-w-0 space-y-6 [counter-reset:section]">
          {error && <Notice>{error}</Notice>}
          <FormSection title="Tax and time" hint="For new invoices. Those already made stay as they are.">
            <div className="grid gap-4 sm:grid-cols-3">
              <Input label="Tax is called" maxLength={30} {...bind('taxName')} />
              <Input label="Rate (%)" type="number" required min={0} max={50} step="0.01" help="0 when you charge no tax" {...bind('taxRate')} />
              <Input label="Days to pay" type="number" required min={0} max={365} {...bind('daysToPay')} />
            </div>
          </FormSection>
          <FormSection title="Where customers pay" hint="Printed on every invoice. When this changes, the other owners get an email.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Bank" maxLength={100} {...bind('bankName')} />
              <Input label="Account number" maxLength={40} inputMode="numeric" {...bind('accountNumber')} />
            </div>
            <Input label="Account name" maxLength={150} {...bind('accountName')} />
            <Textarea label="Anything else to tell them" rows={2} maxLength={500} {...bind('instructions')} />
          </FormSection>
          {!readOnly && <div className="flex justify-end"><Button type="submit" busy={busy} disabled={!dirty}>Save</Button></div>}
        </fieldset>
      </form>
    </Panel>
  );
}
