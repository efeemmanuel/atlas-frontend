/** A new invoice: for one or many deliveries of a client, or for something else. */
'use client';
import { statusWords } from '@/components/shipments/types';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Lines } from '@/components/billing/invoice-paper';
import { sums } from '@/components/billing/types';
import { useGet } from '@/components/platform/types';
import { Button, Checkbox, FormPage, FormSection, Input, ListSelect, Notice, Option, Panel, SearchSelect, Skeleton, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, exactMoney, todayIn } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { FullSalesInvoice } from './types';

interface ToCharge { id: string; number: string; status: string; place: string | null; day: string | null; /** Null: none written down, or paid elsewhere. */ price: number | null; waiting: number | null; left: number; /** The price can't be changed here. */ fixed: boolean; picked?: boolean }
interface Deliveries { customer: { id: string; name: string }; branchId: string | null; deliveries: ToCharge[]; settings: Rules }
interface Rules { taxName: string; taxRate: number; daysToPay: number }
interface Extra { key: number; text: string; quantity: string; unitPrice: string }
interface FormProps { onClose: () => void; onSaved: (i: FullSalesInvoice) => void }
const BACK = { href: '/invoices', label: 'Invoices' };
const later = (d: string, days: number) => new Date(Date.parse(`${d}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

const chargeFor = (q: { customer?: string; branch?: string; shipment?: string }) => `/invoices/deliveries?${new URLSearchParams({ ...(q.customer && { customerPartnerId: q.customer }), ...(q.branch && { branchId: q.branch }), ...(q.shipment && { shipmentId: q.shipment }) })}`;

/** `from` is where it starts: a delivery, or a client with everything that waits for them. */
export function InvoiceForm({ from, ...rest }: FormProps & { from: { shipment?: string; customer?: string; branch?: string } }) {
  const asked = !!(from.shipment || from.customer);
  const { data, error } = useGet<Deliveries>(asked ? chargeFor(from) : null);
  if (error) return <Notice>{error}</Notice>;
  return data || !asked ? <Form known={data} {...rest} /> : <Skeleton className="h-96 w-full" />;
}

function Form({ known, onClose, onSaved }: FormProps & { known?: Deliveries }) {
  const s = useSession();
  const toast = useToast();
  const today = todayIn(s.branding.timezone);
  const { busy, error, run } = useSave();
  const branches = s.branches.filter((b) => b.status === 'active');
  const [next, setNext] = useState(2);
  const { f, set, bind, dirty } = useForm({
    customer: (known ? { id: known.customer.id, label: known.customer.name } : null) as Option | null, branchId: known?.branchId || s.branchId || (branches.length === 1 ? branches[0].id : ''), issuedOn: today, dueOn: known ? later(today, known.settings.daysToPay) : '', note: '',
    picks: {} as Record<string, { on: boolean; price: string }>,
    extras: [] as Extra[],
  });
  // A client picked here brings their deliveries; one that came with the address already did.
  const theirs = useGet<Deliveries>(!known && f.customer && f.branchId ? chargeFor({ customer: f.customer.id, branch: f.branchId }) : null);
  const source = known ?? theirs.data;
  const deliveries = source?.deliveries ?? [];
  const pickOf = (d: ToCharge) => f.picks[d.id] ?? { on: d.picked ?? true, price: d.price === null ? '' : String(d.price) };
  const pick = (d: ToCharge, c: Partial<{ on: boolean; price: string }>) => set({ picks: { ...f.picks, [d.id]: { ...pickOf(d), ...c } } });
  const costOf = (d: ToCharge) => (d.fixed ? d.left : (Number(pickOf(d).price) || 0) + (d.waiting ?? 0));
  const chosen = deliveries.filter((d) => pickOf(d).on);
  const everything = deliveries.length > 0 && chosen.length === deliveries.length;
  const cur = s.branding.currency;
  const change = (key: number, c: Partial<Extra>) => set({ extras: f.extras.map((x) => (x.key === key ? { ...x, ...c } : x)) });
  const amount = (quantity: number, price: number) => Math.round(quantity * Math.round(price * 100)) / 100;
  const lines = [...chosen.map((d) => ({ text: `Delivery ${d.number}${d.place ? ` to ${d.place}` : ''}`, amount: costOf(d) })), ...f.extras.map((x) => ({ text: x.text, amount: amount(Number(x.quantity) || 0, Number(x.unitPrice) || 0) }))];
  const rules = source?.settings;

  const save = () => run(async () => {
    const i = await api<FullSalesInvoice>('/invoices', { method: 'POST', body: {
      customerPartnerId: f.customer?.id, branchId: f.branchId || undefined,
      ...(chosen.length && { deliveries: chosen.map((d) => ({ shipmentId: d.id, ...(!d.fixed && { price: Number(pickOf(d).price) }) })) }),
      extras: f.extras.map((x) => ({ text: x.text, quantity: Number(x.quantity), unitPrice: Number(x.unitPrice) })), issuedOn: f.issuedOn, ...(f.dueOn && { dueOn: f.dueOn }), ...(f.note.trim() && { note: f.note }),
    } });
    toast(`${i.number} made.`);
    onSaved(i);
  });
  return (
    <FormPage back={BACK} title="New invoice" submitLabel="Make invoice" onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}
      summary={<Panel title="So far">{lines.length ? <><Lines lines={lines} currency={cur} taxName={rules?.taxName ?? ''} taxRate={rules?.taxRate ?? 0} {...sums(lines, rules?.taxRate ?? 0)} />{!rules && <p className="mt-3 text-xs text-muted">Tax from your settings is added when you save.</p>}</> : <p className="text-sm text-muted">Nothing on it yet.</p>}</Panel>}>
        <FormSection title="Client">
          {known ? <p className="text-sm font-medium text-fg">{known.customer.name}</p> :
          <div className="grid gap-4 sm:grid-cols-2">
            <SearchSelect label="Client" required placeholder="Search clients" value={f.customer} onChange={(c) => set({ customer: c, picks: {} })} url={(q) => `/partners?status=active&q=${q}`} toOption={(c: { id: string; name: string; code: string }) => ({ id: c.id, label: c.name, note: c.code })} />
            {branches.length > 1 && <ListSelect label="Branch" required options={branches.map((b) => ({ id: b.id, label: b.name }))} value={f.branchId} onChange={(branchId) => set({ branchId, picks: {} })} />}
          </div>}
        </FormSection>
      {theirs.error && <Notice>{theirs.error}</Notice>}
      {deliveries.length > 0 && (
        <FormSection title="Deliveries" hint="Everything not invoiced yet. A price you change here is changed on the delivery too.">
          {deliveries.length > 1 && <Checkbox label={`All ${deliveries.length}`} checked={everything} onChange={(e) => set({ picks: Object.fromEntries(deliveries.map((d) => [d.id, { ...pickOf(d), on: e.target.checked }])) })} />}
          <ul className="space-y-3">
            {deliveries.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-ctl border border-line p-3">
                <div className="min-w-0 flex-1 basis-48">
                  <Checkbox label={`${d.number}${d.place ? ` to ${d.place}` : ''}`} help={[d.day ? `Delivered ${day(d.day)}` : statusWords(d.status), d.waiting && !d.fixed && `${exactMoney(d.waiting, cur)} for waiting comes on top`].filter(Boolean).join('. ')} checked={pickOf(d).on} onChange={(e) => pick(d, { on: e.target.checked })} />
                </div>
                {d.fixed ? <p className="text-sm font-medium tabular-nums text-fg">{exactMoney(d.left, cur)}</p>
                  : <div className="w-40"><Input label={`Price (${cur})`} type="number" inputMode="decimal" min={0.01} step="0.01" required={pickOf(d).on} disabled={!pickOf(d).on} value={pickOf(d).price} onChange={(e) => pick(d, { price: e.target.value })} /></div>}
              </li>
            ))}
          </ul>
        </FormSection>
      )}
      <FormSection title={source ? 'Anything else' : 'What for'} hint={source ? 'Packing, for example.' : 'One line for each service.'}>
        {f.extras.map((x, n) => (
          <div key={x.key} role="group" aria-label={`Line ${n + 1}`} className="grid grid-cols-2 items-end gap-3 rounded-ctl border border-line p-3 sm:grid-cols-[1fr_6rem_9rem_auto]">
            <div className="col-span-2 sm:col-span-1"><Input label="What for" required maxLength={250} placeholder="Packing for ten parcels" value={x.text} onChange={(e) => change(x.key, { text: e.target.value })} /></div>
            <Input label="How many" type="number" required min={0.001} step="0.001" value={x.quantity} onChange={(e) => change(x.key, { quantity: e.target.value })} />
            <Input label={`Price each (${cur})`} type="number" required min={0.01} step="0.01" inputMode="decimal" value={x.unitPrice} onChange={(e) => change(x.key, { unitPrice: e.target.value })} />
            <Button size="icon" variant="ghost" aria-label={`Remove line ${n + 1}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => set({ extras: f.extras.filter((e) => e.key !== x.key) })} />
          </div>
        ))}
        <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => { set({ extras: [...f.extras, { key: next, text: '', quantity: '1', unitPrice: '' }] }); setNext(next + 1); }}>Add a line</Button>
      </FormSection>
      <FormSection title="Dates">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Invoice date" type="date" required max={today} {...bind('issuedOn')} />
          <Input label="Pay by" type="date" min={f.issuedOn} help={known ? undefined : 'Left empty: the usual number of days in your settings'} {...bind('dueOn')} />
        </div>
        <Textarea label="Note on the invoice (optional)" rows={2} maxLength={1000} {...bind('note')} />
      </FormSection>
    </FormPage>
  );
}
