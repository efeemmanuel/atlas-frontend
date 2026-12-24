/** A new invoice: for an order (prices come from the order), or for a service without one. */
'use client';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Lines } from '@/components/billing/invoice-paper';
import { sums } from '@/components/billing/types';
import { useGet } from '@/components/platform/types';
import { Button, FormPage, FormSection, Input, ListSelect, Notice, Option, Panel, SearchSelect, Skeleton, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { exactMoney, num, todayIn } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { FullSalesInvoice } from './types';

interface Start {
  order: { id: string; number: string; branchId: string; customerPartnerId: string; currency: string; status: string };
  lines: { id: string; name: string; unitCode: string; quantity: number; delivered: number; invoiced: number; unitPrice: number; left: number; suggested: number }[];
  settings: Rules;
}
interface Rules { taxName: string; taxRate: number; daysToPay: number }
interface Extra { key: number; text: string; quantity: string; unitPrice: string }
interface FormProps { onClose: () => void; onSaved: (i: FullSalesInvoice) => void }
const BACK = { href: '/invoices', label: 'Invoices' };
const later = (d: string, days: number) => new Date(Date.parse(`${d}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export function InvoiceForm({ orderId, customer, ...rest }: FormProps & { orderId?: string; customer?: Option | null }) {
  const start = useGet<Start>(orderId ? `/invoices/start/${orderId}` : null);
  if (!orderId) return <Form customer={customer} {...rest} />;
  if (start.error) return <Notice>{start.error}</Notice>;
  return start.data ? <Form start={start.data} {...rest} /> : <Skeleton className="h-96 w-full" />;
}

function Form({ start, customer = null, onClose, onSaved }: FormProps & { start?: Start; customer?: Option | null }) {
  const s = useSession();
  const toast = useToast();
  const today = todayIn(s.branding.timezone);
  const { busy, error, run } = useSave();
  const branches = s.branches.filter((b) => b.status === 'active');
  const [next, setNext] = useState(2);
  const { f, set, bind, dirty } = useForm({
    customer, branchId: s.branchId || (branches.length === 1 ? branches[0].id : ''), issuedOn: today, dueOn: start ? later(today, start.settings.daysToPay) : '', note: '',
    quantities: Object.fromEntries((start?.lines ?? []).map((l) => [l.id, String(l.suggested)])) as Record<string, string>,
    extras: (start ? [] : [{ key: 1, text: '', quantity: '1', unitPrice: '' }]) as Extra[],
  });
  const cur = start?.order.currency ?? s.branding.currency;
  const change = (key: number, c: Partial<Extra>) => set({ extras: f.extras.map((x) => (x.key === key ? { ...x, ...c } : x)) });
  const goods = (start?.lines ?? []).filter((l) => Number(f.quantities[l.id]) > 0);
  const amount = (quantity: number, price: number) => Math.round(quantity * Math.round(price * 100)) / 100;
  const lines = [...goods.map((l) => ({ text: `${l.name}, ${num(Number(f.quantities[l.id]))} ${l.unitCode}`, amount: amount(Number(f.quantities[l.id]), l.unitPrice) })), ...f.extras.map((x) => ({ text: x.text, amount: amount(Number(x.quantity) || 0, Number(x.unitPrice) || 0) }))];
  const settled = start ? start.lines.every((l) => l.left === 0) : false;
  const rules = start?.settings;

  const save = () => run(async () => {
    const i = await api<FullSalesInvoice>('/invoices', { method: 'POST', body: {
      ...(start ? { orderId: start.order.id, lines: goods.map((l) => ({ orderLineId: l.id, quantity: Number(f.quantities[l.id]) })) } : { customerPartnerId: f.customer?.id, branchId: f.branchId || undefined }),
      extras: f.extras.map((x) => ({ text: x.text, quantity: Number(x.quantity), unitPrice: Number(x.unitPrice) })), issuedOn: f.issuedOn, ...(f.dueOn && { dueOn: f.dueOn }), ...(f.note.trim() && { note: f.note }),
    } });
    toast(`${i.number} made.`);
    onSaved(i);
  });
  return (
    <FormPage back={BACK} title={start ? `Invoice for ${start.order.number}` : 'New invoice'} submitLabel="Make invoice" onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}
      summary={<Panel title="So far">{lines.length ? <><Lines lines={lines} currency={cur} taxName={rules?.taxName ?? ''} taxRate={rules?.taxRate ?? 0} {...sums(lines, rules?.taxRate ?? 0)} />{!rules && <p className="mt-3 text-xs text-muted">Tax from your settings is added when you save.</p>}</> : <p className="text-sm text-muted">Nothing on it yet.</p>}</Panel>}>
      {start ? (
        <FormSection title="Goods" hint="Starts with what was delivered and not invoiced yet. Prices come from the order.">
          {settled && <Notice tone="neutral">Everything on this order is already on an invoice. You can still charge something else below.</Notice>}
          <ul className="space-y-3">
            {start.lines.map((l) => (
              <li key={l.id} className="flex flex-wrap items-end justify-between gap-3 rounded-ctl border border-line p-3">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="text-sm font-medium text-fg">{l.name}</p>
                  <p className="text-xs text-muted">{num(l.quantity)} {l.unitCode} ordered, {num(l.delivered)} delivered{l.invoiced > 0 && `, ${num(l.invoiced)} invoiced`} · {exactMoney(l.unitPrice, cur)} each</p>
                </div>
                <div className="w-36"><Input label={`Invoice now (${l.unitCode})`} type="number" min={0} max={l.left} step="0.001" disabled={l.left === 0} value={f.quantities[l.id]} onChange={(e) => set({ quantities: { ...f.quantities, [l.id]: e.target.value } })} /></div>
              </li>
            ))}
          </ul>
        </FormSection>
      ) : (
        <FormSection title="Customer" hint="For goods, open the order and choose Make invoice: its prices and quantities come along.">
          <div className="grid gap-4 sm:grid-cols-2">
            <SearchSelect label="Customer" required placeholder="Search customers" value={f.customer} onChange={(c) => set({ customer: c })} url={(q) => `/partners?role=customer&status=active&q=${q}`} toOption={(c: { id: string; name: string; code: string }) => ({ id: c.id, label: c.name, note: c.code })} />
            {branches.length > 1 && <ListSelect label="Branch" required options={branches.map((b) => ({ id: b.id, label: b.name }))} value={f.branchId} onChange={(branchId) => set({ branchId })} />}
          </div>
        </FormSection>
      )}
      <FormSection title={start ? 'Anything else' : 'What for'} hint={start ? 'A delivery fee, for example.' : 'One line for each service.'}>
        {f.extras.map((x, n) => (
          <div key={x.key} role="group" aria-label={`Line ${n + 1}`} className="grid grid-cols-2 items-end gap-3 rounded-ctl border border-line p-3 sm:grid-cols-[1fr_6rem_9rem_auto]">
            <div className="col-span-2 sm:col-span-1"><Input label="What for" required maxLength={250} placeholder="Lagos to Kano, 20 tons" value={x.text} onChange={(e) => change(x.key, { text: e.target.value })} /></div>
            <Input label="How many" type="number" required min={0.001} step="0.001" value={x.quantity} onChange={(e) => change(x.key, { quantity: e.target.value })} />
            <Input label={`Price each (${cur})`} type="number" required min={0.01} step="0.01" inputMode="decimal" value={x.unitPrice} onChange={(e) => change(x.key, { unitPrice: e.target.value })} />
            {(start || f.extras.length > 1) && <Button size="icon" variant="ghost" aria-label={`Remove line ${n + 1}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => set({ extras: f.extras.filter((e) => e.key !== x.key) })} />}
          </div>
        ))}
        <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => { set({ extras: [...f.extras, { key: next, text: '', quantity: '1', unitPrice: '' }] }); setNext(next + 1); }}>Add a line</Button>
      </FormSection>
      <FormSection title="Dates">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Invoice date" type="date" required max={today} {...bind('issuedOn')} />
          <Input label="Pay by" type="date" min={f.issuedOn} help={start ? undefined : 'Left empty: the usual number of days in your settings'} {...bind('dueOn')} />
        </div>
        <Textarea label="Note on the invoice (optional)" rows={2} maxLength={1000} {...bind('note')} />
      </FormSection>
    </FormPage>
  );
}
