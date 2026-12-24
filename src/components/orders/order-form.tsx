/** Create an order, or edit a draft. Saving always leaves a draft; confirming happens on the order itself. */
'use client';
import { toBranch } from '@/components/fleet/branch-field';
import { Plus, Trash2 } from 'lucide-react';
import { ReactNode, useEffect, useState } from 'react';
import { Button, Fact, Facts, FormPage, FormSection, Input, ListSelect, Notice, Option, Panel, SearchSelect, Select, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { addressLine, exactMoney, num, todayIn } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { ReadHint } from '@/components/captures/parts';
import type { Reading } from '@/components/captures/types';
import { FullOrder, Named } from './types';

interface Line {
  key: number;
  /** With what it sells for: null = no price, or not known here. */
  product: (Option & { price?: number | null }) | null;
  from: Option | null;
  quantity: string;
  unitPrice: string;
  /** What was read from the customer's message, when the order starts from one. */
  read?: Reading;
}
/** An order read from a message: what to fill in, what was read, and where saving goes. */
export interface OrderStart {
  path: string;
  source: ReactNode;
  actions: ReactNode;
  customer: Option | null;
  customerRead: Reading;
  addressId: string;
  addressRead: Reading;
  contactName: string;
  contactPhone: string;
  to: string;
  reference: string;
  note: string;
  lines: Line[];
}
interface Address { id: string; type: 'billing' | 'delivery'; isDefault: boolean; label: string | null; line1: string; line2: string | null; city: string | null; state: string | null }

const round2 = (n: number) => Math.round(n * 100) / 100;
const lineTotal = (l: Line) => round2(Number(l.quantity) * Number(l.unitPrice)) || 0;

export function OrderForm({ order: o, start, customer: startWith = null, branch: startAt, lines, products = {}, locations = {}, onClose, onSaved }: { order?: FullOrder; start?: OrderStart; customer?: Option | null; branch?: string; lines?: Line[]; products?: Record<string, Named | null>; locations?: Record<string, Named | null>; onClose: () => void; onSaved: (order: FullOrder) => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const currency = o?.currency ?? s.branding.currency;
  const needsWarehouse = s.moduleOn('inventory');
  const canPickWarehouse = s.moduleOn('locations') && s.can('locations.view');
  const branches = s.branches.filter((b) => b.status === 'active' || b.id === o?.branchId);
  const branch = branches.find((b) => b.id === s.branchId) ?? (branches.length === 1 ? branches[0] : undefined);

  const { f, set, bind, dirty } = useForm({
    branchId: o?.branchId ?? startAt ?? branch?.id ?? '',
    customer: start?.customer ?? startWith,
    addressId: start?.addressId ?? '',
    contactName: o?.deliveryContactName ?? start?.contactName ?? '',
    contactPhone: o?.deliveryContactPhone ?? start?.contactPhone ?? '',
    orderDate: o?.orderDate ?? todayIn(s.branding.timezone),
    from: o?.expectedDeliveryFrom ?? '',
    to: o?.expectedDeliveryTo ?? start?.to ?? '',
    reference: o?.customerReference ?? start?.reference ?? '',
    note: o?.note ?? start?.note ?? '',
    lines: (o?.lines.map((l) => ({
      key: l.lineNumber,
      product: { id: l.productId, label: products[l.productId]?.name ?? 'Current product', price: products[l.productId]?.price },
      from: l.shipFromLocationId ? { id: l.shipFromLocationId, label: locations[l.shipFromLocationId]?.name ?? 'Current warehouse' } : null,
      quantity: String(l.quantity),
      unitPrice: String(l.unitPrice),
    })) ?? start?.lines ?? lines ?? [{ key: 1, product: null, from: null, quantity: '', unitPrice: '' }]) as Line[],
  });

  // The chosen customer's addresses.
  const customerId = o?.customerPartnerId ?? f.customer?.id;
  const [found, setFound] = useState<{ customerId: string; name: string; addresses: Address[]; error: string }>();
  useEffect(() => {
    if (!customerId) return;
    let current = true;
    api(`/partners/${customerId}`)
      .then((c) => current && setFound({ customerId, name: c.name, addresses: c.addresses, error: '' }))
      .catch((e) => current && setFound({ customerId, name: '', addresses: [], error: e.message }));
    return () => {
      current = false;
    };
  }, [customerId]);
  const customer = found?.customerId === customerId ? found : undefined;
  const byDefault = customer?.addresses.filter((a) => a.type === 'delivery').sort((a, b) => Number(b.isDefault) - Number(a.isDefault))[0];

  const setLine = (key: number, changes: Partial<Line>) => set({ lines: f.lines.map((l) => (l.key === key ? { ...l, ...changes } : l)) });
  // A new line starts with the last line's warehouse: most orders ship from one place.
  const addLine = () => set({ lines: [...f.lines, { key: Math.max(0, ...f.lines.map((l) => l.key)) + 1, product: null, from: f.lines.at(-1)?.from ?? null, quantity: '', unitPrice: '' }] });

  const save = () =>
    run(async () => {
      const body = {
        ...(!o && { branchId: f.branchId, customerPartnerId: f.customer?.id }),
        ...(f.addressId && { deliveryAddressId: f.addressId }),
        deliveryContactName: text(f.contactName),
        deliveryContactPhone: text(f.contactPhone),
        orderDate: f.orderDate,
        expectedDeliveryFrom: text(f.from),
        expectedDeliveryTo: text(f.to),
        customerReference: text(f.reference),
        note: text(f.note),
        lines: f.lines.map((l) => ({ productId: l.product?.id, shipFromLocationId: l.from?.id ?? null, quantity: Number(l.quantity), unitPrice: Number(l.unitPrice) })),
      };
      const saved = start ? (await api<{ order: FullOrder }>(start.path, { method: 'POST', body })).order : await api<FullOrder>(o ? `/orders/${o.id}` : '/orders', { method: o ? 'PATCH' : 'POST', body });
      toast(o ? `${saved.number} saved.` : `${saved.number} created as a draft.`);
      onSaved(saved);
    });

  const total = exactMoney(round2(f.lines.reduce((t, l) => t + lineTotal(l), 0)), currency);
  const address = customer?.addresses.find((a) => a.id === f.addressId) ?? (o ? o.deliveryAddress : byDefault);
  const chosen = f.lines.filter((l) => l.product);
  const summary = (
    <Panel title="Summary">
      <div className="space-y-4">
        {customer?.name ? (
          <Facts>
            <Fact label="Customer">{customer.name}</Fact>
            <Fact label="Deliver to">{address && addressLine(address)}</Fact>
          </Facts>
        ) : (
          <p className="text-sm text-muted">The customer, products and total show here as you fill in the order.</p>
        )}
        {chosen.length > 0 && (
          <ul className="space-y-2 border-t border-line pt-4 text-sm">
            {chosen.map((l) => (
              <li key={l.key} className="flex justify-between gap-3">
                <span className="min-w-0 break-words text-muted">{l.quantity && `${num(Number(l.quantity))} × `}{l.product!.label}</span>
                <span className="shrink-0 tabular-nums text-fg">{exactMoney(lineTotal(l), currency)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="flex items-baseline justify-between border-t border-line pt-4 text-sm text-muted">Total <span className="text-xl font-semibold tabular-nums text-fg">{total}</span></p>
        <p className="text-xs text-muted">This saves a draft. You can check it, then confirm it on the next page.</p>
      </div>
    </Panel>
  );

  return (
    <FormPage summary={summary} back={start ? { href: '/ai-orders', label: 'AI orders' } : { href: '/orders', label: 'Orders' }} title={o ? `Edit ${o.number}` : start ? 'Check this order' : 'New order'} actions={start?.actions} submitLabel={o ? 'Save' : 'Save draft'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}>
      {start?.source}
      <FormSection title="Customer and delivery">
      {s.moduleOn('branches') && <ListSelect label="Branch" required disabled={!!o} options={branches.map(toBranch)} value={f.branchId} onChange={(branchId) => set({ branchId })} />}
      <SearchSelect
        label="Customer"
        required
        disabled={!!o}
        placeholder="Search name, code or phone"
        value={o ? { id: o.customerPartnerId, label: customer?.name ?? '' } : f.customer}
        onChange={(c) => set({ customer: c, addressId: '' })}
        url={(q) => `/partners?role=customer&status=active&q=${q}`}
        toOption={(p) => ({ id: p.id, label: p.name, note: [p.code, p.phone].filter(Boolean).join(' · ') })}
      />
      <ReadHint reading={start?.customerRead} chosen={!!f.customer} onPick={(id, label) => set({ customer: { id, label }, addressId: '' })} />
      {customer?.error && <Notice>{customer.error}</Notice>}
      {customer && !customer.error && !o && !byDefault && (
        <Notice tone="warn">
          {customer.addresses.length ? `${customer.name} has no delivery address. Choose another address below.` : `${customer.name} has no address yet. `}
          {!customer.addresses.length && f.customer && (s.can('partners.edit')
            // A new tab, so this half-filled order isn't lost. Pick the customer again here once the address is saved.
            ? <a href={`/customers/${f.customer.id}`} target="_blank" rel="noopener" className="font-medium underline decoration-2 underline-offset-4">Add an address for {customer.name}</a>
            : 'Ask someone who manages customers to add one.')}
        </Notice>
      )}
      {customer && (o || customer.addresses.length > 0) && (
        <Select label="Deliver to" required={!o && !byDefault} {...bind('addressId')} value={!o && f.addressId === byDefault?.id ? '' : f.addressId}>
          {o ? <option value="">{addressLine(o.deliveryAddress)}</option> : <option value="" disabled={!byDefault}>{byDefault ? addressLine(byDefault) : 'Choose…'}</option>}
          {customer.addresses.filter((a) => o || a !== byDefault).map((a) => <option key={a.id} value={a.id}>{addressLine(a)}{a.type === 'billing' ? ' (billing)' : ''}</option>)}
        </Select>
      )}
      <ReadHint reading={start?.addressRead} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Delivery contact" maxLength={150} help={o ? undefined : "Blank uses the address's contact"} {...bind('contactName')} />
        <Input label="Contact phone" type="tel" maxLength={20} {...bind('contactPhone')} />
      </div>
      </FormSection>
      <FormSection title="Dates and reference">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Order date" type="date" required {...bind('orderDate')} />
        <Input label="Customer reference" maxLength={100} {...bind('reference')} />
        <Input label="Deliver from" type="date" {...bind('from')} />
        <Input label="Deliver by" type="date" min={f.from || undefined} {...bind('to')} />
      </div>
      </FormSection>
      <FormSection title="Products">
        {f.lines.map((l, i) => (
          <div key={l.key} role="group" aria-label={`Line ${i + 1}`} className="space-y-3 rounded-ctl border border-line p-3">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <SearchSelect<NonNullable<Line['product']>>
                  label="Product"
                  required
                  placeholder="Search name, SKU or barcode"
                  value={l.product}
                  onChange={(p) => setLine(l.key, { product: p, ...(p?.price != null && (!l.unitPrice || Number(l.unitPrice) === l.product?.price) && { unitPrice: String(p.price) }) })}
                  url={(q) => `/products?status=active&search=${q}`}
                  toOption={(p) => ({ id: p.id, label: p.name, note: `${p.sku} · ${p.unitCode}`, price: p.price as number | null })}
                />
              </div>
              {f.lines.length > 1 && <Button size="icon" variant="ghost" aria-label={`Remove line ${i + 1}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => set({ lines: f.lines.filter((x) => x.key !== l.key) })} />}
            </div>
            <ReadHint reading={l.read} chosen={!!l.product} onPick={(id, label) => setLine(l.key, { product: { id, label } })} />
            <div className={`grid grid-cols-2 gap-3 ${canPickWarehouse ? 'md:grid-cols-4' : ''}`}>
              <Input label="Quantity" type="number" required min={0.001} step="0.001" value={l.quantity} onChange={(e) => setLine(l.key, { quantity: e.target.value })} />
              <Input label={`Unit price (${currency})`} type="number" required min={0} step="0.01" value={l.unitPrice} onChange={(e) => setLine(l.key, { unitPrice: e.target.value })} />
              {canPickWarehouse && (
                <div className="col-span-2">
                  <SearchSelect
                    label="Ship from"
                    required={needsWarehouse}
                    none={needsWarehouse ? undefined : 'Not set'}
                    placeholder="Search warehouses and stores"
                    value={l.from}
                    onChange={(w) => setLine(l.key, { from: w })}
                    url={(q) => `/locations?status=active&q=${q}`}
                    toOption={(w) => ({ id: w.id, label: w.name, note: [w.code, s.branches.find((b) => b.id === w.branchId)?.name].filter(Boolean).join(' · ') })}
                  />
                </div>
              )}
            </div>
            {l.product?.price != null && l.unitPrice !== '' && Number(l.unitPrice) < l.product.price && <p className="text-xs text-warn">Below the price of {exactMoney(l.product.price, currency)}{s.branding.protection.prices && ': somebody else has to approve it'}.</p>}
            {l.product?.price === null && s.branding.protection.prices && <p className="text-xs text-warn">This product has no price, so somebody else has to approve the order.</p>}
            <p className="text-right text-sm text-muted">Line total <span className="font-medium tabular-nums text-fg">{exactMoney(lineTotal(l), currency)}</span></p>
          </div>
        ))}
        <div className="flex items-center justify-between">
          <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={addLine}>Add product</Button>
          <p className="text-sm text-muted lg:hidden">Total <span className="text-base font-semibold tabular-nums text-fg">{total}</span></p>
        </div>
      </FormSection>
      <FormSection title="Note">
        <Textarea aria-label="Note" maxLength={1000} {...bind('note')} />
      </FormSection>
    </FormPage>
  );
}
