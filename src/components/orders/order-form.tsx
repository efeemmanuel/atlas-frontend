/** Create an order, or edit a draft. Saving always leaves a draft; confirming happens on the order itself. */
'use client';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, FormPage, Input, Notice, Option, SearchSelect, Select, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { addressLine, exactMoney, todayIn } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { FullOrder, Named } from './types';

interface Line {
  key: number;
  product: Option | null;
  from: Option | null;
  quantity: string;
  unitPrice: string;
}
interface Address { id: string; type: 'billing' | 'delivery'; isDefault: boolean; label: string | null; line1: string; line2: string | null; city: string | null; state: string | null }

const round2 = (n: number) => Math.round(n * 100) / 100;
const lineTotal = (l: Line) => round2(Number(l.quantity) * Number(l.unitPrice)) || 0;

export function OrderForm({ order: o, products = {}, locations = {}, onClose, onSaved }: { order?: FullOrder; products?: Record<string, Named | null>; locations?: Record<string, Named | null>; onClose: () => void; onSaved: (order: FullOrder) => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const currency = o?.currency ?? s.branding.currency;
  const needsWarehouse = s.moduleOn('inventory');
  const canPickWarehouse = s.moduleOn('locations') && s.can('locations.view');
  const branches = s.branches.filter((b) => b.status === 'active' || b.id === o?.branchId);
  const branch = branches.find((b) => b.id === s.branchId) ?? (branches.length === 1 ? branches[0] : undefined);

  const { f, set, bind, dirty } = useForm({
    branchId: o?.branchId ?? branch?.id ?? '',
    customer: null as Option | null,
    addressId: '',
    contactName: o?.deliveryContactName ?? '',
    contactPhone: o?.deliveryContactPhone ?? '',
    orderDate: o?.orderDate ?? todayIn(s.branding.timezone),
    from: o?.expectedDeliveryFrom ?? '',
    to: o?.expectedDeliveryTo ?? '',
    reference: o?.customerReference ?? '',
    note: o?.note ?? '',
    lines: (o?.lines.map((l) => ({
      key: l.lineNumber,
      product: { id: l.productId, label: products[l.productId]?.name ?? 'Current product' },
      from: l.shipFromLocationId ? { id: l.shipFromLocationId, label: locations[l.shipFromLocationId]?.name ?? 'Current location' } : null,
      quantity: String(l.quantity),
      unitPrice: String(l.unitPrice),
    })) ?? [{ key: 1, product: null, from: null, quantity: '', unitPrice: '' }]) as Line[],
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
      const saved = await api<FullOrder>(o ? `/orders/${o.id}` : '/orders', { method: o ? 'PATCH' : 'POST', body });
      toast(o ? `${saved.number} saved.` : `${saved.number} created as a draft.`);
      onSaved(saved);
    });

  return (
    <FormPage back={{ href: '/orders', label: 'Orders' }} title={o ? `Edit ${o.number}` : 'New order'} submitLabel={o ? 'Save' : 'Save draft'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}>
      <Select label="Branch" required disabled={!!o} {...bind('branchId')}>
        <option value="" disabled>Choose…</option>
        {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </Select>
      <SearchSelect
        label="Customer"
        required
        disabled={!!o}
        placeholder="Search name, code or phone"
        value={o ? { id: o.customerPartnerId, label: customer?.name ?? '' } : f.customer}
        onChange={(c) => set({ customer: c, addressId: '' })}
        url={(q) => `/partners?role=customer&status=active&limit=20&q=${q}`}
        toOption={(p) => ({ id: p.id, label: p.name, note: [p.code, p.phone].filter(Boolean).join(' · ') })}
      />
      {customer?.error && <Notice>{customer.error}</Notice>}
      {customer && !customer.error && !o && !byDefault && (
        <Notice tone="warn">{customer.addresses.length ? `${customer.name} has no delivery address. Choose another address below.` : `${customer.name} has no address yet. Add one on the Customers screen first.`}</Notice>
      )}
      {customer && (o || customer.addresses.length > 0) && (
        <Select label="Deliver to" required={!o && !byDefault} {...bind('addressId')}>
          {o ? <option value="">{addressLine(o.deliveryAddress)}</option> : <option value="" disabled={!byDefault}>{byDefault ? addressLine(byDefault) : 'Choose…'}</option>}
          {customer.addresses.filter((a) => o || a !== byDefault).map((a) => <option key={a.id} value={a.id}>{addressLine(a)}{a.type === 'billing' ? ' (billing)' : ''}</option>)}
        </Select>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Delivery contact" maxLength={150} help={o ? undefined : "Blank uses the address's contact"} {...bind('contactName')} />
        <Input label="Contact phone" type="tel" maxLength={20} {...bind('contactPhone')} />
        <Input label="Order date" type="date" required {...bind('orderDate')} />
        <Input label="Customer reference" maxLength={100} {...bind('reference')} />
        <Input label="Deliver from" type="date" {...bind('from')} />
        <Input label="Deliver by" type="date" min={f.from || undefined} {...bind('to')} />
      </div>

      <section className="space-y-3 border-t border-line pt-4">
        <h3 className="text-sm font-semibold text-fg">Products</h3>
        {f.lines.map((l, i) => (
          <div key={l.key} role="group" aria-label={`Line ${i + 1}`} className="space-y-3 rounded-ctl border border-line p-3">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <SearchSelect
                  label="Product"
                  required
                  placeholder="Search name, SKU or barcode"
                  value={l.product}
                  onChange={(p) => setLine(l.key, { product: p })}
                  url={(q) => `/products?status=active&limit=20&search=${q}`}
                  toOption={(p) => ({ id: p.id, label: p.name, note: `${p.sku} · ${p.unitCode}` })}
                />
              </div>
              {f.lines.length > 1 && <Button size="icon" variant="ghost" aria-label={`Remove line ${i + 1}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => set({ lines: f.lines.filter((x) => x.key !== l.key) })} />}
            </div>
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
                    url={(q) => `/locations?status=active&limit=20&q=${q}`}
                    toOption={(w) => ({ id: w.id, label: w.name, note: [w.code, s.branches.find((b) => b.id === w.branchId)?.name].filter(Boolean).join(' · ') })}
                  />
                </div>
              )}
            </div>
            <p className="text-right text-sm text-muted">Line total <span className="font-medium tabular-nums text-fg">{exactMoney(lineTotal(l), currency)}</span></p>
          </div>
        ))}
        <div className="flex items-center justify-between">
          <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={addLine}>Add product</Button>
          <p className="text-sm text-muted">Total <span className="text-base font-semibold tabular-nums text-fg">{exactMoney(round2(f.lines.reduce((t, l) => t + lineTotal(l), 0)), currency)}</span></p>
        </div>
      </section>
      <Textarea label="Note" maxLength={1000} {...bind('note')} />
    </FormPage>
  );
}
