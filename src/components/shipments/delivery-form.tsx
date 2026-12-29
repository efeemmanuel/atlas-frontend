/** One delivery on one page: who asked, where from, where to, what, and who carries it. */
'use client';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { useEffect, useEffectEvent, useState } from 'react';
import { toBranch, useFirstBranch } from '@/components/fleet/branch-field';
import { FeeFrom, payersFor, payerWords } from '@/components/cash/types';
import { Driver, Vehicle } from '@/components/fleet/types';
import { GoalPin } from '@/components/map/icons';
import type { Place } from '@/components/map/map-view';
import { PlaceField } from '@/components/map/place-field';
import { AddressSearch, FoundNote } from '@/components/map/address-search';
import { useGet } from '@/components/platform/types';
import { Button, Fact, Facts, FormPage, FormSection, Input, ListSelect, Notice, Option, Panel, SearchSelect, Segmented, Select, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { addressLine, day, exactMoney, num, todayIn } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { useFields, useSession } from '@/lib/session';
import { placeQuery, PlaceNote, useKnownPlaces } from './known-place';
import { RiderPicks } from './rider-picks';
import { Address, FullShipment } from './types';

/** `saved`: taken from a saved address, so its pin no longer fits once the address is typed over. */
interface Spot { line1: string; city: string; state: string; pin: Place | null; saved: boolean }
const spot = (a?: Address | null): Spot => ({ line1: a?.line1 ?? '', city: a?.city ?? '', state: a?.state ?? '', pin: a?.latitude != null && a.longitude != null ? { lat: Number(a.latitude), lng: Number(a.longitude) } : null, saved: false });
const send = (p: Spot) => ({ line1: p.line1.trim(), ...(p.city.trim() && { city: p.city.trim() }), ...(p.state.trim() && { state: p.state.trim() }), ...(p.pin && { latitude: p.pin.lat, longitude: p.pin.lng }) });
interface Item { key: number; description: string; quantity: string }

/** People add many deliveries in a row, mostly for one branch: start with the one used last on this device. */
const LAST = 'atlas:delivery-branch';
function lastBranch() {
  try { return localStorage.getItem(LAST) ?? ''; } catch { return ''; }
}
function keepBranch(id: string) {
  try { localStorage.setItem(LAST, id); } catch { /* private window */ }
}

/** How a client did it last time: who paid, and where it was picked up. Null when nobody knows; that never stops the form. */
export function useUsual() {
  return (customerId: string) => api<{ feeFrom: FeeFrom | null; pickup: Address | null }>(`/deliveries/usual?customerId=${customerId}`).catch(() => null);
}

/** The last delivery to a phone number: who it is and where they live. */
interface Before { name: string | null; email: string | null; address: Address | null; times: number; lastOn: string }
function useBefore(phone: string, onAnswer: (b: Before | null) => void) {
  const asked = phone.replace(/[^\d+]/g, ''), tell = useEffectEvent(onAnswer);
  useEffect(() => {
    let current = true;
    // Only helps: without an answer people type as always.
    const t = setTimeout(() => (asked.length < 10 ? Promise.resolve({ found: null }) : api<{ found: Before | null }>(`/deliveries/before?phone=${encodeURIComponent(asked)}`)).then((r) => current && tell(r.found), () => undefined), 400);
    return () => { current = false; clearTimeout(t); };
  }, [asked]);
}

export function useCanCreateDeliveries() {
  return useSession().can('shipments.manage');
}

export function DeliveryForm({ delivery: x, customer, client = null, onClose, onSaved }: { delivery?: FullShipment; customer?: string; /** Chosen already, for a new one. */ client?: Option | null; onClose: () => void; onSaved: (x: FullShipment) => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const usual = useUsual();
  const today = todayIn(s.branding.timezone);
  const branches = s.branches.filter((b) => b.status === 'active' && s.canAt('shipments.manage', b.id));
  const picked = useFirstBranch();
  const [last] = useState(lastBranch);
  const first = picked || last;
  /** Off: its own goods, so nobody asked for it, all the money is its own, and they leave from its own branch. */
  const { clients } = s.branding.switches;
  const home = (id: string) => { const b = clients || x ? undefined : branches.find((o) => o.id === id); return b?.line1 ? spot({ ...b, line1: b.line1 }) : null; };
  const firstBranch = x?.branchId ?? (branches.some((b) => b.id === first) ? first : branches.length === 1 ? branches[0].id : '');
  const [elsewhere, setElsewhere] = useState(false);
  const [nextKey, setNextKey] = useState(1000);
  const { f, set, bind, dirty } = useForm({
    branchId: firstBranch,
    customer: (x?.customerPartnerId ? { id: x.customerPartnerId, label: customer ?? 'Chosen client' } : client) as Option | null,
    from: home(firstBranch) ?? spot(x?.pickupAddress), to: spot(x?.destinationAddress),
    receiverName: x?.receiverName ?? '', receiverPhone: x?.receiverPhone ?? '', receiverEmail: x?.receiverEmail ?? '',
    items: (x?.lines.map((l, key) => ({ key, description: l.description ?? '', quantity: String(l.quantityPlanned) })) ?? [{ key: 0, description: '', quantity: '1' }]) as Item[],
    deliverOn: x ? (x.expectedDeliveryTo ?? '') : today, note: x?.note ?? '',
    charge: x?.charge ? String(x.charge) : '', collectGoods: x?.collectGoods ? String(x.collectGoods) : '', feeFrom: (x?.feeFrom ?? s.branding.feeFrom ?? 'paid') as FeeFrom,
    carriedBy: 'own' as 'own' | 'other', rider: '', riderPhone: '', riderEmail: '', riderPlate: '',
    driver: null as Option | null, vehicle: null as Option | null,
  });
  const ask = useFields('delivery'), email = ask('receiverEmail', x?.receiverEmail), note = ask('note', x?.note);
  const [before, setBefore] = useState<Before | null>(null);
  /** Somebody who ordered before is filled in. What somebody typed stays; what came from another number goes, so nobody gets the address of somebody else. */
  const knows = (b: Before | null) => {
    const mine = (now: string, was?: string | null) => !now.trim() || now === (was ?? '');
    setBefore(b);
    if (!b && !before) return;
    set({
      ...(mine(f.receiverName, before?.name) && { receiverName: b?.name ?? '' }), ...(mine(f.receiverEmail, before?.email) && { receiverEmail: b?.email ?? '' }),
      ...(mine(f.to.line1, before?.address?.line1) && { to: { ...spot(b?.address), saved: !!b?.address } }),
    });
  };
  useBefore(!clients && !x ? f.receiverPhone : '', knows);
  const seesCustomers = clients && s.can('partners.view');
  const mayChoose = !x && !!f.branchId && s.canAt('shipments.dispatch', f.branchId);
  const mayAssign = mayChoose && s.can('fleet.view');
  /** Somebody who doesn't work here: only a name, and a phone or email for their link. */
  const outside = mayChoose && (!mayAssign || f.carriedBy === 'other');
  const rider = outside ? f.rider.trim() : '';
  // Money: the price of the delivery, and what is collected at the door for the goods.
  const prices = s.can('private.prices');
  const charge = Number(f.charge) || 0, cashOn = s.branding.switches.cashAtDoor, goods = prices && cashOn ? Number(f.collectGoods) || 0 : 0;
  const payers = payersFor(cashOn, goods > 0, clients);
  const feeFrom = payers.includes(f.feeFrom) ? f.feeFrom : clients ? 'client' : 'paid';
  const cur = s.branding.currency;
  const atDoor = goods + (charge && feeFrom === 'receiver' ? charge : 0), forClient = goods - (charge && feeFrom === 'goods' ? charge : 0);
  const driver = mayAssign && !outside ? f.driver : null;
  const vehicle = mayAssign && !outside ? f.vehicle : null;
  const change = (key: number, c: Partial<Item>) => set({ items: f.items.map((i) => (i.key === key ? { ...i, ...c } : i)) });
  const dayFor = f.deliverOn > today ? f.deliverOn : today;

  /** A new one starts like this client's last one. What somebody typed already stays. */
  const choose = async (customer: Option | null) => {
    set({ customer });
    const u = !x && customer && (await usual(customer.id));
    if (u) set({ ...(u.feeFrom && { feeFrom: u.feeFrom }), ...(u.pickup && !f.from.line1.trim() && { from: { ...spot(u.pickup), saved: true } }) });
  };
  const given = !x && client?.id;
  useEffect(() => {
    if (given) usual(given).then((u) => u && set({ ...(u.feeFrom && { feeFrom: u.feeFrom }), ...(u.pickup && { from: { ...spot(u.pickup), saved: true } }) }));
    // Once, for the client the page was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [given]);

  const save = () => run(async () => {
    const saved = await api<FullShipment>(x ? `/deliveries/${x.id}` : '/deliveries', {
      method: x ? 'PATCH' : 'POST',
      body: {
        ...(x && { updatedAt: x.updatedAt }),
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
        <Fact label="Of that for the client">{clients && goods > 0 && exactMoney(Math.max(0, forClient), cur)}</Fact>
        {mayChoose && <Fact label="Carried by">{[driver?.label, vehicle?.label, rider].filter(Boolean).join(' · ') || 'Nobody yet'}</Fact>}
      </Facts>
    </Panel>
  );

  return (
    <FormPage back={x ? { href: `/shipments/${x.id}`, label: x.number } : { href: '/today', label: "Today's deliveries" }} title={x ? `Edit ${x.number}` : 'New delivery'} submitLabel={x ? 'Save' : driver || rider ? 'Save and assign' : 'Save delivery'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty} summary={summary}>
      <FormSection title={clients ? 'Who asked for it' : 'When, and from where'} hint={!clients && !x && f.branchId && !home(f.branchId) ? 'Give your branch its address once, under Branches, and it is filled in here.' : undefined}>
        <div className="grid gap-4 sm:grid-cols-2">
          {seesCustomers && <SearchSelect label="Client" none="No saved client" placeholder="Search name, code or phone" value={f.customer} onChange={choose} url={(q) => `/partners?status=active&q=${q}`} toOption={(p) => ({ id: p.id, label: p.name, note: [p.code, p.phone].filter(Boolean).join(' · ') })} />}
          {!x && branches.length > 1 && <ListSelect label="Branch" required options={branches.map(toBranch)} value={f.branchId} onChange={(branchId) => { const from = home(branchId); set({ branchId, driver: null, vehicle: null, ...(from && { from }) }); }} />}
          <Input label="Deliver on" type="date" {...bind('deliverOn')} />
        </div>
        {!elsewhere && home(f.branchId) ? (
          <div className="flex items-center justify-between gap-3 text-sm">
            <p className="min-w-0"><span className="block text-[13px] text-muted">Leaves from</span><span className="font-medium text-fg">{addressLine(f.from)}</span></p>
            <Button size="sm" variant="ghost" onClick={() => setElsewhere(true)}>Somewhere else</Button>
          </div>
        ) : (<SpotFields label="Pick up from" value={f.from} onChange={(from) => set({ from })} customerId={seesCustomers ? f.customer?.id : undefined} map />)}
      </FormSection>
      <FormSection title="Where it goes">
        <div className="grid gap-4 sm:grid-cols-2">
          {clients && <Input label="Who receives it" required maxLength={150} {...bind('receiverName')} />}
          <Input label="Their phone" type="tel" maxLength={20} placeholder="0803 123 4567" help={before ? `Ordered before: ${before.times} ${before.times === 1 ? 'delivery' : 'deliveries'}, the last on ${day(before.lastOn)}.` : clients ? 'For delivery updates by WhatsApp or SMS.' : 'Somebody who ordered before is filled in from here.'} {...bind('receiverPhone')} />
          {!clients && <Input label="Customer" required maxLength={150} {...bind('receiverName')} />}
        </div>
        <SpotFields label="Deliver to" required value={f.to} onChange={(to) => set({ to })} customerId={seesCustomers ? f.customer?.id : undefined} phone={f.receiverPhone} map />
        {email.show && <Input label="Their email" type="email" required={email.required} maxLength={254} {...bind('receiverEmail')} />}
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
        <FormSection title="Money" hint={cashOn ? 'Leave it empty when there is nothing to pay or collect.' : 'Leave it empty when there is nothing to pay.'}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={`Price of the delivery (${cur})`} type="number" inputMode="decimal" min={0} step="0.01" {...bind('charge')} />
            <Select label="Who pays it" disabled={!charge} value={feeFrom} onChange={(e) => set({ feeFrom: e.target.value as FeeFrom })}>{payers.map((k) => <option key={k} value={k}>{payerWords(k, clients)}</option>)}</Select>
            {cashOn && <Input label={`Collect for the goods (${cur})`} type="number" inputMode="decimal" min={0} step="0.01" help={clients ? 'What the receiver pays for the goods themselves. It belongs to the client.' : 'What the customer still pays for the goods.'} {...bind('collectGoods')} />}
          </div>
          {goods > 0 && seesCustomers && !f.customer && <Notice tone="warn">Choose the client at the top, so Atlas knows whose money this is.</Notice>}
          {clients && forClient < 0 && <Notice tone="warn">The price is more than what is collected for the goods. Let somebody else pay it.</Notice>}
          {atDoor > 0 && <p className="text-sm text-fg">The rider collects <strong className="tabular-nums">{exactMoney(atDoor, cur)}</strong>.{clients && goods > 0 && forClient >= 0 && <> You pay <strong className="tabular-nums">{exactMoney(forClient, cur)}</strong> of it to {f.customer?.label ?? 'the client'}.</>}</p>}
        </FormSection>
      )}
      {mayChoose && (
        <FormSection title="Who carries it" hint="You can also choose this later.">
          {mayAssign && <Segmented label="Carried by" value={f.carriedBy} onChange={(carriedBy) => set({ carriedBy })} items={[{ value: 'own', label: 'Our rider' }, { value: 'other', label: 'Somebody else' }]} />}
          {outside && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Name of the rider" maxLength={150} required={!!(f.riderPhone || f.riderEmail || f.riderPlate)} {...bind('rider')} />
              <Input label="Their phone" type="tel" maxLength={20} placeholder="0803 123 4567" {...bind('riderPhone')} />
              <Input label="Their email" type="email" maxLength={254} {...bind('riderEmail')} />
              <Input label="Plate number" maxLength={20} value={f.riderPlate} onChange={(e) => set({ riderPlate: e.target.value.toUpperCase() })} />
            </div>
          )}
          {mayAssign && !outside && (
            <>
              <RiderPicks wait={!f.to.pin ? 'address' : f.from.line1.trim() && !f.from.pin ? 'pickup' : undefined} job={{ branchId: f.branchId, date: dayFor, ...(f.to.pin && { latitude: String(f.to.pin.lat), longitude: String(f.to.pin.lng) }), ...(f.from.pin && { fromLatitude: String(f.from.pin.lat), fromLongitude: String(f.from.pin.lng) }) }} chosen={f.driver?.id} onPick={(r) => set({ driver: { id: r.driverId, label: r.driver }, vehicle: { id: r.vehicleId, label: r.vehicle } })} />
              <div className="grid gap-4 sm:grid-cols-2">
                <SearchSelect label="Rider" none="Nobody yet" required={!!f.vehicle} placeholder="Search name, code or phone" empty="No rider is free with a valid licence." value={f.driver} onChange={(d) => set({ driver: d, ...(d?.own && { vehicle: d.own }) })} url={(q) => `/drivers/assignable?date=${dayFor}&q=${q}`} toOption={(d: Driver) => ({ id: d.id, label: d.fullName, note: d.code, own: d.assigned ? { id: d.assigned.id, label: d.assigned.registration } : undefined })} />
                <SearchSelect label="Vehicle" none="None yet" required={!!f.driver} placeholder="Search registration, make or model" empty="No vehicle is free with the papers you require." value={f.vehicle} onChange={(v) => set({ vehicle: v, ...(v?.own && !f.driver && { driver: v.own }) })} url={(q) => `/vehicles/assignable?date=${dayFor}&q=${q}`} toOption={(v: Vehicle) => ({ id: v.id, label: v.registrationNumber, note: v.code, own: v.assigned ? { id: v.assigned.id, label: v.assigned.name } : undefined })} />
              </div>
            </>
          )}
        </FormSection>
      )}
      {note.show && <Textarea label="Note" required={note.required} rows={2} maxLength={1000} {...bind('note')} />}
    </FormPage>
  );
}

/** An address: typed, or one tap on an address the client already has. */
function SpotFields({ label, value: v, onChange, customerId, required, map, phone }: { /** Of the receiver: where they got the last one. */ phone?: string; label: string; value: Spot; onChange: (v: Spot) => void; customerId?: string; required?: boolean; map?: boolean }) {
  const type = (c: Partial<Spot>) => onChange({ ...v, ...c, ...(v.saved && { pin: null, saved: false }) });
  const needed = !required && !v.line1.trim();
  const ask = map && !v.pin ? placeQuery({ line1: v.line1, city: v.city, phone }) : null, known = useKnownPlaces([ask])(ask);
  return (
    <div className="space-y-3">
      {customerId && !v.line1.trim() && <SavedAddresses key={customerId} label={label} customerId={customerId} onPick={(a) => onChange({ ...spot(a), saved: true })} />}
      {map && <AddressSearch near={v.pin} onPick={(f) => onChange({ line1: f.line1, city: f.city, state: f.state, pin: f.place, saved: false })} />}
      <Input label={label} required={required} maxLength={200} placeholder="14 Allen Avenue" value={v.line1} onChange={(e) => type({ line1: e.target.value })} />
      {known && <PlaceNote place={known} used={false} onUse={(p) => onChange({ line1: p.by === 'receiver' ? p.line1 : v.line1, city: v.city || (p.city ?? ''), state: v.state || (p.state ?? ''), pin: { lat: p.latitude, lng: p.longitude }, saved: false })} />}
      {map && !v.pin && !known && v.line1.trim() && <FoundNote text={[v.line1, v.city, v.state].map((t) => t.trim()).filter(Boolean).join(', ')} onUse={(a) => onChange({ ...v, city: v.city || a.city, state: v.state || a.state, pin: a.place, saved: false })} />}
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
