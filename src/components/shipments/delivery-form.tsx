/** One delivery on one page: who asked, where from, where to, what, and who carries it. No order or stock needed. */
'use client';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toBranch, useFirstBranch } from '@/components/fleet/branch-field';
import { FEE_FROM, FeeFrom } from '@/components/cash/types';
import { Driver, Vehicle, withClient } from '@/components/fleet/types';
import { GoalPin } from '@/components/map/icons';
import type { Place } from '@/components/map/map-view';
import { PlaceField } from '@/components/map/place-field';
import { AddressSearch } from '@/components/map/address-search';
import { useGet } from '@/components/platform/types';
import { ProcessRow } from '@/components/processes/types';
import { Button, Fact, Facts, FormPage, FormSection, Input, ListSelect, Notice, Option, Panel, SearchSelect, Segmented, Select, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { addressLine, day, exactMoney, isHidden, num, todayIn } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { RiderPicks } from './rider-picks';
import { Address, FullShipment } from './types';

/** `saved`: taken from a saved address, so its pin no longer fits once the address is typed over. */
interface Spot { line1: string; city: string; state: string; pin: Place | null; saved: boolean }
const spot = (a?: Address | null): Spot => ({ line1: a?.line1 ?? '', city: a?.city ?? '', state: a?.state ?? '', pin: a?.latitude != null && a.longitude != null ? { lat: Number(a.latitude), lng: Number(a.longitude) } : null, saved: false });
const send = (p: Spot) => ({ line1: p.line1.trim(), ...(p.city.trim() && { city: p.city.trim() }), ...(p.state.trim() && { state: p.state.trim() }), ...(p.pin && { latitude: p.pin.lat, longitude: p.pin.lng }) });
type Customer = Option & { who?: { name: string; phone: string; email: string } };
interface Item { key: number; description: string; quantity: string }

/** People add many deliveries in a row, mostly for one branch: start with the one used last on this device. */
const LAST = 'atlas:delivery-branch';
function lastBranch() {
  try { return localStorage.getItem(LAST) ?? ''; } catch { return ''; }
}
function keepBranch(id: string) {
  try { localStorage.setItem(LAST, id); } catch { /* private window */ }
}

export function useCanCreateDeliveries() {
  return useSession().can('shipments.manage');
}

export function DeliveryForm({ delivery: x, customer, onClose, onSaved }: { delivery?: FullShipment; customer?: string; onClose: () => void; onSaved: (x: FullShipment) => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const today = todayIn(s.branding.timezone);
  const branches = s.branches.filter((b) => b.status === 'active' && s.canAt('shipments.manage', b.id));
  const picked = useFirstBranch();
  const [last] = useState(lastBranch);
  const first = picked || last;
  const [nextKey, setNextKey] = useState(1000);
  const { f, set, bind, dirty } = useForm({
    branchId: x?.branchId ?? (branches.some((b) => b.id === first) ? first : branches.length === 1 ? branches[0].id : ''),
    customer: (x?.customerPartnerId ? { id: x.customerPartnerId, label: customer ?? 'Chosen customer' } : null) as Customer | null,
    from: spot(x?.pickupAddress), to: spot(x?.destinationAddress),
    receiverName: x?.receiverName ?? '', receiverPhone: x?.receiverPhone ?? '', receiverEmail: x?.receiverEmail ?? '',
    items: (x?.lines.map((l, key) => ({ key, description: l.description ?? '', quantity: String(l.quantityPlanned) })) ?? [{ key: 0, description: '', quantity: '1' }]) as Item[],
    deliverOn: x ? (x.expectedDeliveryTo ?? '') : today, note: x?.note ?? '',
    charge: x?.charge ? String(x.charge) : '', collectGoods: x?.collectGoods ? String(x.collectGoods) : '', feeFrom: (x?.feeFrom ?? s.branding.feeFrom ?? 'client') as FeeFrom,
    carriedBy: 'own' as 'own' | 'other', rider: '', riderPhone: '', riderEmail: '', riderPlate: '',
    driver: null as Option | null, vehicle: null as Option | null, process: null as Option | null,
  });
  const seesCustomers = s.moduleOn('customers') && s.can('partners.view');
  const mayChoose = !x && !!f.branchId && s.canAt('shipments.assign', f.branchId);
  const mayAssign = mayChoose && s.can('drivers.view') && s.can('vehicles.view');
  /** Somebody who doesn't work here: only a name, and a phone or email for their link. */
  const outside = mayChoose && (!mayAssign || f.carriedBy === 'other');
  const rider = outside ? f.rider.trim() : '';
  // Without a fleet of its own it sends its own goods: whoever buys is mostly whoever receives.
  const sells = !s.moduleOn('fleet');
  const mayStart = !x && s.moduleOn('plans') && !!f.branchId && s.canAt('processes.start', f.branchId) && s.can('processes.view');
  // Money: the price of the delivery, and what is collected at the door for the goods.
  const prices = s.can('private.prices'), collects = prices && s.moduleOn('cash');
  const charge = Number(f.charge) || 0, goods = collects ? Number(f.collectGoods) || 0 : 0;
  const payers = (Object.keys(FEE_FROM) as FeeFrom[]).filter((k) => k === 'receiver' ? collects : k === 'goods' ? goods > 0 : true);
  const feeFrom = payers.includes(f.feeFrom) ? f.feeFrom : 'client';
  const cur = s.branding.currency;
  const atDoor = goods + (charge && feeFrom === 'receiver' ? charge : 0), forClient = goods - (charge && feeFrom === 'goods' ? charge : 0);
  const driver = mayAssign && !outside ? f.driver : null;
  const vehicle = mayAssign && !outside ? f.vehicle : null;
  const change = (key: number, c: Partial<Item>) => set({ items: f.items.map((i) => (i.key === key ? { ...i, ...c } : i)) });
  const dayFor = f.deliverOn > today ? f.deliverOn : today;

  const save = () => run(async () => {
    const saved = await api<FullShipment>(x ? `/deliveries/${x.id}` : '/deliveries', {
      method: x ? 'PATCH' : 'POST',
      body: {
        ...(!x && { branchId: f.branchId }),
        ...(f.customer && { customerId: f.customer.id }),
        ...(f.from.line1.trim() && { pickup: send(f.from) }),
        address: send(f.to),
        receiverName: f.receiverName.trim(),
        ...(f.receiverPhone.trim() && { receiverPhone: f.receiverPhone.trim() }),
        ...(f.receiverEmail.trim() && { receiverEmail: f.receiverEmail.trim() }),
        items: f.items.map((i) => ({ description: i.description.trim(), quantity: Number(i.quantity) })),
        ...(f.deliverOn && { deliverOn: f.deliverOn }),
        ...(text(f.note) && { note: f.note.trim() }),
        ...(prices && charge > 0 && { charge, feeFrom }),
        ...(goods > 0 && { collectGoods: goods }),
        ...(driver && vehicle && { driverId: driver.id, vehicleId: vehicle.id }),
        ...(rider && { rider: { truckDriver: rider, truckDriverPhone: text(f.riderPhone) ?? undefined, truckDriverEmail: text(f.riderEmail) ?? undefined, truckPlate: text(f.riderPlate) ?? undefined } }),
      },
    });
    // The delivery is saved by now, so a problem here must not look like it wasn't.
    if (f.process && mayStart) {
      const body = { processId: f.process.id, branchId: f.branchId, title: `Delivery to ${saved.receiverName}`.slice(0, 150), dueOn: text(f.deliverOn), links: [{ recordType: 'shipment', recordId: saved.id }] };
      await api('/process-runs', { method: 'POST', body }).catch((e: Error) => toast(`The process wasn't started: ${e.message}`, 'bad'));
    }
    if (!x) keepBranch(f.branchId);
    toast(x ? `${saved.number} saved.` : driver || rider ? `${saved.number} given to ${driver?.label ?? rider}.` : `${saved.number} saved. Choose who carries it next.`);
    onSaved(saved);
  });

  const summary = (
    <Panel title="This delivery">
      <Facts>
        <Fact label="From">{f.from.line1 && addressLine(f.from)}</Fact>
        <Fact label="To">{[f.receiverName, f.to.line1 && addressLine(f.to)].filter(Boolean).join(' · ') || 'Not filled in yet'}</Fact>
        <Fact label="Items">{f.items.filter((i) => i.description.trim()).map((i) => `${num(Number(i.quantity) || 0)} ${i.description}`).join(', ')}</Fact>
        <Fact label="Deliver on">{f.deliverOn && (f.deliverOn === today ? 'Today' : day(f.deliverOn))}</Fact>
        <Fact label="Price">{charge > 0 && exactMoney(charge, cur)}</Fact>
        <Fact label="To collect at the door">{atDoor > 0 && exactMoney(atDoor, cur)}</Fact>
        <Fact label="Of that for the customer">{goods > 0 && exactMoney(Math.max(0, forClient), cur)}</Fact>
        {mayChoose && <Fact label="Carried by">{[driver?.label, vehicle?.label, rider].filter(Boolean).join(' · ') || 'Nobody yet'}</Fact>}
      </Facts>
    </Panel>
  );

  return (
    <FormPage back={x ? { href: `/shipments/${x.id}`, label: x.number } : { href: '/today', label: 'Today' }} title={x ? `Edit ${x.number}` : 'New delivery'} submitLabel={x ? 'Save' : driver || rider ? 'Save and assign' : 'Save delivery'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty} summary={summary}>
      <FormSection title={sells ? 'Who it is for' : 'Who asked for it'}>
        <div className="grid gap-4 sm:grid-cols-2">
          {seesCustomers && <SearchSelect label="Customer" none="No saved customer" placeholder="Search name, code or phone" value={f.customer} onChange={(c: Customer | null) => set({ customer: c, ...(sells && c?.who && { receiverName: c.who.name, receiverPhone: c.who.phone, receiverEmail: c.who.email }) })} url={(q) => `/partners?role=customer&status=active&q=${q}`} toOption={(p) => ({ id: p.id, who: { name: p.name ?? '', phone: isHidden(p.phone) ? '' : (p.phone ?? ''), email: isHidden(p.email) ? '' : (p.email ?? '') }, label: p.name, note: [p.code, p.phone].filter(Boolean).join(' · ') })} />}
          {!x && branches.length > 1 && <ListSelect label="Branch" required options={branches.map(toBranch)} value={f.branchId} onChange={(branchId) => set({ branchId, driver: null, vehicle: null })} />}
          <Input label="Deliver on" type="date" {...bind('deliverOn')} />
        </div>
        <SpotFields label="Pick up from" value={f.from} onChange={(from) => set({ from })} customerId={seesCustomers && !sells ? f.customer?.id : undefined} />
      </FormSection>
      <FormSection title="Where it goes">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Who receives it" required maxLength={150} {...bind('receiverName')} />
          <Input label="Their phone" type="tel" maxLength={20} placeholder="0803 123 4567" help="For delivery updates by WhatsApp or SMS." {...bind('receiverPhone')} />
        </div>
        <SpotFields label="Deliver to" required value={f.to} onChange={(to) => set({ to })} customerId={seesCustomers ? f.customer?.id : undefined} map />
        <Input label="Their email" type="email" maxLength={254} {...bind('receiverEmail')} />
      </FormSection>
      <FormSection title="What is delivered">
        {f.items.map((i, n) => (
          <div key={i.key} className="flex items-end gap-2">
            <div className="min-w-0 flex-1"><Input label="Item" required maxLength={150} placeholder="Box of shoes" value={i.description} onChange={(e) => change(i.key, { description: e.target.value })} /></div>
            <div className="w-24 shrink-0"><Input label="How many" type="number" required min={0.001} step="0.001" value={i.quantity} onChange={(e) => change(i.key, { quantity: e.target.value })} /></div>
            {f.items.length > 1 && <Button size="icon" variant="ghost" aria-label={`Remove item ${n + 1}`} icon={<Trash2 className="h-4 w-4" />} onClick={() => set({ items: f.items.filter((o) => o.key !== i.key) })} />}
          </div>
        ))}
        {f.items.length < 50 && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => { set({ items: [...f.items, { key: nextKey, description: '', quantity: '1' }] }); setNextKey(nextKey + 1); }}>Add item</Button>}
      </FormSection>
      {prices && (
        <FormSection title="Money" hint={collects ? 'Leave it empty when there is nothing to pay or collect.' : undefined}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={`Price of the delivery (${cur})`} type="number" inputMode="decimal" min={0} step="0.01" {...bind('charge')} />
            <Select label="Who pays it" disabled={!charge} value={feeFrom} onChange={(e) => set({ feeFrom: e.target.value as FeeFrom })}>{payers.map((k) => <option key={k} value={k}>{FEE_FROM[k]}</option>)}</Select>
            {collects && <Input label={`Collect for the goods (${cur})`} type="number" inputMode="decimal" min={0} step="0.01" help="What the receiver pays for the goods themselves. It belongs to the customer." {...bind('collectGoods')} />}
          </div>
          {goods > 0 && seesCustomers && !f.customer && <Notice tone="warn">Choose the customer at the top, so Atlas knows whose money this is.</Notice>}
          {forClient < 0 && <Notice tone="warn">The price is more than what is collected for the goods. Let somebody else pay it.</Notice>}
          {atDoor > 0 && <p className="text-sm text-fg">The driver collects <strong className="tabular-nums">{exactMoney(atDoor, cur)}</strong>.{goods > 0 && forClient >= 0 && <> You pay <strong className="tabular-nums">{exactMoney(forClient, cur)}</strong> of it to {f.customer?.label ?? 'the customer'}.</>}</p>}
        </FormSection>
      )}
      {(mayChoose || mayStart) && (
        <FormSection title="Who carries it" hint="You can also choose this later.">
          {mayAssign && <Segmented label="Carried by" value={f.carriedBy} onChange={(carriedBy) => set({ carriedBy })} items={[{ value: 'own', label: 'Our driver' }, { value: 'other', label: 'Somebody else' }]} />}
          {outside && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Name of the rider or driver" maxLength={150} required={!!(f.riderPhone || f.riderEmail || f.riderPlate)} {...bind('rider')} />
              <Input label="Their phone" type="tel" maxLength={20} placeholder="0803 123 4567" {...bind('riderPhone')} />
              <Input label="Their email" type="email" maxLength={254} {...bind('riderEmail')} />
              <Input label="Plate number" maxLength={20} value={f.riderPlate} onChange={(e) => set({ riderPlate: e.target.value.toUpperCase() })} />
            </div>
          )}
          {mayAssign && !outside && (
            <>
              <RiderPicks chosen={f.driver?.id} onPick={(r) => set({ driver: { id: r.driverId, label: r.driver }, vehicle: { id: r.vehicleId, label: r.vehicle } })} />
              <div className="grid gap-4 sm:grid-cols-2">
                <SearchSelect label="Driver" none="Nobody yet" required={!!f.vehicle} placeholder="Search name, code or phone" empty="No driver is free with a valid licence." value={f.driver} onChange={(d) => set({ driver: d, ...(d?.own && { vehicle: d.own }) })} url={(q) => `/drivers/assignable?date=${dayFor}&q=${q}`} toOption={(d: Driver) => ({ id: d.id, label: d.fullName, note: d.code, own: d.assigned ? { id: d.assigned.id, label: d.assigned.registration } : undefined })} />
                <SearchSelect label="Vehicle" none="None yet" required={!!f.driver} placeholder="Search registration, make or model" empty="No vehicle is free with all its documents valid." value={f.vehicle} onChange={(v) => set({ vehicle: v, ...(v?.own && !f.driver && { driver: v.own }) })} url={(q) => `/vehicles/assignable?date=${dayFor}&q=${q}`} toOption={(v: Vehicle) => ({ id: v.id, label: v.registrationNumber, note: `${v.code}${withClient(v)}`, own: v.assigned ? { id: v.assigned.id, label: v.assigned.name } : undefined })} />
              </div>
            </>
          )}
          {mayStart && <SearchSelect label="Follow a template" none="No template" placeholder="Search templates" empty="No template is ready to use yet." value={f.process} onChange={(p) => set({ process: p })} url={(q) => `/processes?show=plain&q=${q}`} toOption={(p: ProcessRow) => ({ id: p.id, label: p.name, note: p.number })} />}
        </FormSection>
      )}
      <Textarea label="Note" rows={2} maxLength={1000} {...bind('note')} />
    </FormPage>
  );
}

/** An address: typed, or one tap on an address the customer already has. */
function SpotFields({ label, value: v, onChange, customerId, required, map }: { label: string; value: Spot; onChange: (v: Spot) => void; customerId?: string; required?: boolean; map?: boolean }) {
  const type = (c: Partial<Spot>) => onChange({ ...v, ...c, ...(v.saved && { pin: null, saved: false }) });
  const needed = !required && !v.line1.trim();
  return (
    <div className="space-y-3">
      {customerId && !v.line1.trim() && <SavedAddresses key={customerId} label={label} customerId={customerId} onPick={(a) => onChange({ ...spot(a), saved: true })} />}
      {map && <AddressSearch near={v.pin} onPick={(f) => onChange({ line1: f.line1, city: f.city, state: f.state, pin: f.place, saved: false })} />}
      <Input label={label} required={required} maxLength={200} placeholder="14 Allen Avenue" value={v.line1} onChange={(e) => type({ line1: e.target.value })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="City" maxLength={100} disabled={needed} value={v.city} onChange={(e) => type({ city: e.target.value })} />
        <Input label="State" maxLength={100} disabled={needed} value={v.state} onChange={(e) => type({ state: e.target.value })} />
      </div>
      {map && v.line1.trim() && <PlaceField key={v.saved ? 'saved' : 'typed'} value={v.pin} onChange={(pin) => onChange({ ...v, pin })} pin={<GoalPin />} />}
    </div>
  );
}

function SavedAddresses({ label, customerId, onPick }: { label: string; customerId: string; onPick: (a: Address) => void }) {
  const { data } = useGet<{ addresses: (Address & { id: string })[] }>(`/partners/${customerId}`);
  if (!data?.addresses.length) return null;
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={`${label}: saved addresses`}>
      {data.addresses.slice(0, 4).map((a) => <Button key={a.id} size="sm" variant="secondary" icon={<MapPin className="h-3.5 w-3.5" />} onClick={() => onPick(a)}><span className="max-w-60 truncate">{addressLine(a)}</span></Button>)}
    </div>
  );
}
