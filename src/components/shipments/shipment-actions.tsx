/** The steps a delivery can take from its current status, each with its own short form. */
'use client';
import { Copy, Mail, MessageCircle, MessageSquareText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Dialog, FormDialog, Input, Notice, Option, SearchSelect, Segmented, Select, Skeleton, Textarea, useToast } from '@/components/ui';
import { PaidFields, usePaid } from '@/components/cash/paid-fields';
import { Driver, Vehicle, VEHICLE_TYPES } from '@/components/fleet/types';
import { useGet } from '@/components/platform/types';
import { api, ApiError } from '@/lib/api';
import { daysBack, when, words } from '@/lib/format';
import { text, useForm, useRecords, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { driverCount } from './proof';
import { RiderPicks } from './rider-picks';
import { Quantities, QuantityRow, useQuantities } from './quantities';
import { FullShipment, Shipment, ShipmentReason } from './types';
import { Where, whatsapp } from './where-it-is';

export const LABELS = {
  assign: 'Assign',
  reassign: 'Change who carries it',
  ready: 'Mark ready',
  dispatch: 'Dispatch',
  truck: 'Vehicle and who goes along',
  receiverLink: 'Receiver link',
  driverLink: 'Rider link',
  deliver: 'Mark delivered',
  noCode: 'Deliver without the code',
  fail: 'Delivery failed',
  retry: 'Try again',
  return: 'Return goods',
  delay: 'Delay reason',
  cancel: 'Cancel delivery',
};
export type Action = keyof typeof LABELS;

export interface ShipmentRights { assign: boolean; dispatch: boolean; deliver: boolean; cancel: boolean; links: boolean; /** The business tells receivers itself, so they can have a link. */ receivers?: boolean; /** Every delivery needs the receiver's code. */ code?: boolean; /** ... unless this person may do without. */ noCode?: boolean }
const NEEDS: Record<Action, keyof ShipmentRights> = {
  assign: 'assign', reassign: 'assign', truck: 'assign', ready: 'dispatch', dispatch: 'dispatch', receiverLink: 'links', driverLink: 'links',
  deliver: 'deliver', noCode: 'noCode', fail: 'deliver', retry: 'deliver', return: 'deliver', delay: 'deliver', cancel: 'cancel',
};

/** The main next step, and the others for the More menu. The API has the last word on each. */
export function actionsFor(x: Pick<FullShipment, 'status' | 'late' | 'onTime'>, can: ShipmentRights): { main?: Action; more: Action[] } {
  const delay: Action[] = (x.late || x.onTime === false) && can.deliver ? ['delay'] : [];
  const link: Action[] = can.links ? ['driverLink'] : [];
  /** Of these, the ones this person may do. */
  const may = (...a: Action[]) => a.filter((x) => can[NEEDS[x]]);
  const coded = can.code;
  switch (x.status) {
    case 'draft':
      return { main: may('assign')[0], more: may('cancel') };
    case 'assigned':
      return { main: may('dispatch')[0], more: [...link, ...may('ready', 'reassign'), ...delay, ...may('cancel')] };
    case 'ready':
      return { main: may('dispatch')[0], more: [...link, ...may('reassign'), ...delay, ...may('cancel')] };
    case 'dispatched':
    case 'in_transit': {
      const all: Action[] = [...(can.links && can.receivers ? (['receiverLink'] as const) : []), ...(coded ? [] : may('deliver')), ...link, ...may('truck'), ...delay, ...may('fail'), ...(coded ? may('noCode') : [])];
      return { main: all[0], more: all.slice(1) };
    }
    case 'delivery_failed':
      return { main: may('retry')[0], more: [...may('return'), ...may('truck'), ...delay] };
    default:
      return { more: delay };
  }
}

interface Props {
  shipment: FullShipment;
  onClose: () => void;
  onDone: () => void;
}

export function ActionDialog({ action, rows, delayReasons, ...p }: Props & { action: Action; rows: QuantityRow[]; delayReasons: ShipmentReason[] }) {
  switch (action) {
    case 'assign':
    case 'reassign':
      return <AssignDialog {...p} />;
    case 'truck':
      return <TruckDialog {...p} />;
    case 'driverLink':
      return <LinkDialog role="driver" {...p} />;
    case 'receiverLink':
      return <LinkDialog role="receiver" {...p} />;
    case 'dispatch':
      return <DispatchDialog rows={rows} {...p} />;
    case 'deliver':
      return <DeliverDialog rows={rows} reasons={delayReasons} {...p} />;
    case 'noCode':
      return <DeliverDialog withoutCode rows={rows} reasons={delayReasons} {...p} />;
    case 'fail':
      return <FailDialog {...p} />;
    case 'return':
      return <ReturnDialog {...p} />;
    case 'delay':
      return <DelayDialog reasons={delayReasons} {...p} />;
    default:
      return <NoteDialog action={action} {...p} />;
  }
}

/** Posts one step, says so, and closes. */
function useStep({ shipment, onDone }: { shipment: Shipment; onDone: () => void }) {
  const toast = useToast();
  const save = useSave();
  const post = (path: string, body: object, said: string) =>
    save.run(async () => {
      await api(`/shipments/${shipment.id}/${path}`, { method: 'POST', body });
      toast(`${shipment.number} ${said}.`);
      onDone();
    });
  return { ...save, post };
}

const NOTES = {
  ready: { title: 'Mark ready?', text: 'The goods are packed and waiting to leave.', said: 'is ready' },
  retry: { title: 'Try the delivery again?', text: 'The goods are still on the vehicle and go back on the road.', said: 'is back in transit' },
  cancel: { title: 'Cancel this delivery?', text: "The goods haven't left. This can't be undone.", said: 'cancelled' },
};

function NoteDialog({ action, ...p }: Props & { action: keyof typeof NOTES }) {
  const { busy, error, post } = useStep(p);
  const [note, setNote] = useState('');
  const n = NOTES[action];
  return (
    <FormDialog title={n.title} submitLabel={LABELS[action]} danger={action === 'cancel'} onClose={p.onClose} onSubmit={() => post(action, { note: text(note) }, n.said)} busy={busy} error={error}>
      <p className="text-sm text-muted">{n.text}</p>
      <Textarea label="Note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}

/** `to`: the vehicle already chosen, e.g. the one the delivery was dropped on. */
export function AssignDialog({ to, ...p }: { shipment: Shipment; onClose: () => void; onDone: () => void; to?: Option }) {
  const s = useSession();
  const x = p.shipment;
  const { busy, error, post } = useStep(p);
  const ownPossible = s.can('drivers.view') && s.can('vehicles.view');
  const drivers = useRecords<Driver>('/drivers', [ownPossible ? x.driverId : null]);
  const vehicles = useRecords<Vehicle>('/vehicles', [ownPossible ? x.vehicleId : null]);
  const { f, set, bind } = useForm({
    provision: (ownPossible ? ((!to && x.provision) || 'internal') : 'external') as 'internal' | 'external',
    driver: undefined as Option | null | undefined, // undefined = whoever has it now
    vehicle: to as Option | null | undefined,
    providerName: x.providerName ?? '',
    providerContact: x.providerContact ?? '',
    providerReference: x.providerReference ?? '',
    ...truckOf(x),
  });
  const follower = useFollower(x);
  const goes = f.follower === undefined ? follower : f.follower;
  // Licence and documents must be valid on the day it's delivered, or today if that has passed.
  const today = daysBack(0);
  const date = x.expectedDeliveryFrom && x.expectedDeliveryFrom > today ? x.expectedDeliveryFrom : today;
  const branch = (id: string) => (s.branches.length > 1 ? ` · ${s.branches.find((b) => b.id === id)?.name ?? ''}` : '');
  const nowDriver = drivers[x.driverId ?? ''];
  const nowVehicle = vehicles[x.vehicleId ?? ''];
  const driver = f.driver === undefined ? (nowDriver ? { id: nowDriver.id, label: nowDriver.fullName } : null) : f.driver;
  const vehicle = f.vehicle === undefined ? (nowVehicle ? { id: nowVehicle.id, label: nowVehicle.registrationNumber } : null) : f.vehicle;

  const save = () =>
    f.provision === 'internal'
      ? post('assign', { provision: 'internal', driverId: driver?.id, vehicleId: vehicle?.id, followedBy: goes?.id ?? null }, 'assigned')
      : post('assign', { provision: 'external', providerName: text(f.providerName) ?? undefined, ...truckBody(f), followedBy: goes?.id ?? null, providerContact: text(f.providerContact), providerReference: text(f.providerReference) }, 'assigned');

  return (
    <FormDialog title={to ? `Put ${x.number} on ${to.label}?` : `Who carries ${x.number}?`} submitLabel="Assign" onClose={p.onClose} onSubmit={save} busy={busy} error={error}>
      {ownPossible && <Segmented label="Carried by" value={f.provision} onChange={(provision) => set({ provision })} items={[{ value: 'internal', label: 'Our rider' }, { value: 'external', label: 'Somebody else' }]} />}
      {f.provision === 'internal' && (
        <>
          <RiderPicks job={{ shipmentId: x.id }} chosen={driver?.id} onPick={(r) => set({ driver: { id: r.driverId, label: r.driver }, vehicle: { id: r.vehicleId, label: r.vehicle } })} />
          <SearchSelect label="Rider" required placeholder="Search name, code or phone" empty="No rider is free with a valid licence." value={driver} onChange={(d) => set({ driver: d, ...(d?.own && !to && { vehicle: d.own }) })} url={(q) => `/drivers/assignable?date=${date}&q=${q}`} toOption={(d: Driver) => ({ id: d.id, label: d.fullName, note: `${d.code}${branch(d.branchId)}`, own: d.assigned ? { id: d.assigned.id, label: d.assigned.registration } : undefined })} />
          <SearchSelect label="Vehicle" required placeholder="Search registration, make or model" empty="No vehicle is free with all its documents valid." value={vehicle} onChange={(v) => set({ vehicle: v, ...(v?.own && !driver && { driver: v.own }) })} url={(q) => `/vehicles/assignable?date=${date}&q=${q}`} toOption={(v: Vehicle) => ({ id: v.id, label: v.registrationNumber, note: `${v.code}${branch(v.branchId)}`, own: v.assigned ? { id: v.assigned.id, label: v.assigned.name } : undefined })} />
        </>
      )}
      {f.provision === 'external' && (
        <>
          <TruckFields f={f} set={set} />
          <Input label="Company or owner" required={!f.truckDriver.trim()} help="Leave it empty if they work for themselves." maxLength={150} {...bind('providerName')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Their contact" maxLength={150} {...bind('providerContact')} />
            <Input label="Their reference" maxLength={100} {...bind('providerReference')} />
          </div>
        </>
      )}
      <Follower value={goes} onChange={(follower) => set({ follower })} />
    </FormDialog>
  );
}

const truckOf = (x: Shipment) => ({ truckDriver: x.truckDriver ?? '', truckDriverPhone: x.truckDriverPhone ?? '', truckDriverEmail: x.truckDriverEmail ?? '', truckPlate: x.truckPlate ?? '', truckType: x.truckType ?? '', follower: undefined as Option | null | undefined });
type TruckForm = ReturnType<typeof truckOf>;
const truckBody = (f: TruckForm) => ({ truckDriver: text(f.truckDriver), truckDriverPhone: text(f.truckDriverPhone), truckDriverEmail: text(f.truckDriverEmail), truckPlate: text(f.truckPlate), truckType: text(f.truckType) });

/** Who goes along now, by name. */
function useFollower(x: Shipment): Option | null {
  const { data } = useGet<Where>(x.followedBy ? `/shipments/${x.id}/where` : null);
  return x.followedBy ? { id: x.followedBy, label: data?.follower?.name ?? 'Somebody' } : null;
}

function TruckFields({ f, set }: { f: TruckForm; set: (v: Partial<TruckForm>) => void }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Rider's name" maxLength={150} value={f.truckDriver} onChange={(e) => set({ truckDriver: e.target.value })} />
        <Input label="Rider's phone" type="tel" maxLength={20} placeholder="0803 123 4567" value={f.truckDriverPhone} onChange={(e) => set({ truckDriverPhone: e.target.value })} />
        <Input label="Rider's email" type="email" maxLength={254} value={f.truckDriverEmail} onChange={(e) => set({ truckDriverEmail: e.target.value })} />
        <Input label="Plate number" maxLength={20} value={f.truckPlate} onChange={(e) => set({ truckPlate: e.target.value.toUpperCase() })} />
        <Select label="Kind of vehicle" value={f.truckType} onChange={(e) => set({ truckType: e.target.value })}>
          <option value="">Not known</option>
          {VEHICLE_TYPES.map((t) => <option key={t} value={t}>{words(t)}</option>)}
        </Select>
      </div>
      <p className="text-sm text-muted">With a name, and a phone or email, you can send the rider a link, and see where the goods are.</p>
    </>
  );
}

const Follower = ({ value, onChange }: { value: Option | null; onChange: (v: Option | null) => void }) => (
  <SearchSelect label="Who goes along? (optional)" none="Nobody" placeholder="Search your people" value={value} onChange={onChange} url={(q) => `/following/people?q=${encodeURIComponent(q)}`} toOption={(p: { id: string; name: string }) => ({ id: p.id, label: p.name })} />
);

/** On the road: the vehicle broke down, or somebody else goes along. */
function TruckDialog(p: Props) {
  const x = p.shipment;
  const { busy, error, post } = useStep(p);
  const { f, set } = useForm({ ...truckOf(x), note: '' });
  const now = useFollower(x);
  const goes = f.follower === undefined ? now : f.follower;
  const rented = x.provision === 'external';
  return (
    <FormDialog title={rented ? `Vehicle and who goes along with ${x.number}` : `Who goes along with ${x.number}?`} submitLabel="Save" onClose={p.onClose} onSubmit={() => post('truck', { ...(rented && truckBody(f)), followedBy: goes?.id ?? null, note: text(f.note) ?? undefined }, 'saved')} busy={busy} error={error}>
      {rented && <TruckFields f={f} set={set} />}
      {rented && <p className="text-sm text-muted">A new rider needs a new link: the old one stops working.</p>}
      <Follower value={goes} onChange={(follower) => set({ follower })} />
      <Textarea label="What happened?" maxLength={300} placeholder="The first bike broke down at Ojota" value={f.note} onChange={(e) => set({ note: e.target.value })} />
    </FormDialog>
  );
}

function DispatchDialog({ rows, ...p }: Props & { rows: QuantityRow[] }) {
  const { busy, error, setError, post } = useStep(p);
  // Undefined while loading, null when the rider hasn't counted: then it starts from what was planned.
  const [count, setCount] = useState<Record<string, number> | null>();
  const q = useQuantities(rows, count ?? {});
  useEffect(() => {
    api(`/shipments/${p.shipment.id}/proof`).then((r) => setCount(driverCount(r.custody) ?? null), (e) => { setError(e.message); setCount(null); });
  }, [p.shipment.id, setError]);
  return (
    <FormDialog title={`Dispatch ${p.shipment.number}?`} submitLabel="Dispatch" onClose={p.onClose} onSubmit={() => post('dispatch', { lines: q.lines() }, 'dispatched')} busy={busy || count === undefined} error={error}>
      <p className="text-sm text-muted">Check what the rider takes along. This can&apos;t be undone.</p>
      {count && rows.some((r) => count[r.id] !== undefined && count[r.id] !== r.expected) && <Notice tone="warn">The rider counted a different amount from the plan. Their count is filled in below.</Notice>}
      {count === undefined ? <Skeleton className="h-16 w-full" /> : <Quantities value={q} what="Loaded" />}
    </FormDialog>
  );
}

function ReasonSelect({ reasons, value, onChange }: { reasons: ShipmentReason[]; value: string; onChange: (id: string) => void }) {
  return (
    <Select label="Reason" required value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="" disabled>Choose…</option>
      {reasons.filter((r) => r.isActive).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
    </Select>
  );
}

function DeliverDialog({ rows, reasons, withoutCode, ...p }: Props & { rows: QuantityRow[]; reasons: ShipmentReason[]; withoutCode?: boolean }) {
  const [why, setWhy] = useState('');
  const { busy, error, run } = useStep(p);
  const toast = useToast();
  const s = useSession();
  const x = p.shipment;
  // Whoever may not see amounts hears from the API that money was to be collected, and then says what was paid.
  const [asked, setAsked] = useState(false);
  const known = s.can('private.prices');
  const expected = known ? Math.round(((x.collectGoods ?? 0) + (x.feeFrom === 'receiver' ? (x.charge ?? 0) : 0)) * 100) / 100 : null;
  const collects = expected !== null ? expected > 0 : asked;
  const paid = usePaid(expected);
  const q = useQuantities(rows);
  const [reasonId, setReasonId] = useState('');
  const [note, setNote] = useState('');
  const late = p.shipment.late && !p.shipment.delayReasonId;
  const save = () => run(async () => {
    if (collects && !paid.body) throw new Error('Choose how it was paid.');
    try {
      await api(`/shipments/${x.id}/${withoutCode ? 'deliver-without-code' : 'deliver'}`, { method: 'POST', body: { ...(withoutCode && { reason: why.trim() }), lines: q.lines(), ...(collects && { paid: paid.body }), ...(late && { delayReasonId: reasonId, delayNote: text(note) }) } });
    } catch (e) {
      if (expected === null && !asked && e instanceof ApiError && e.code === 'CASH_PAID_REQUIRED') return setAsked(true);
      throw e;
    }
    toast(`${x.number} delivered.`);
    p.onDone();
  });
  return (
    <FormDialog title={`${p.shipment.number} delivered?`} submitLabel="Mark delivered" onClose={p.onClose} onSubmit={save} busy={busy} error={error}>
      <p className="text-sm text-muted">Enter what the receiver accepted. This can&apos;t be undone.</p>
      {withoutCode && <Notice tone="warn">{s.branding.tellReceivers ? 'The receiver' : 'The client'} gets a message that this was delivered without the code, and the owners are told.</Notice>}
      {withoutCode && <Textarea label="Why is there no code?" required maxLength={300} value={why} onChange={(e) => setWhy(e.target.value)} />}
      <Quantities value={q} what="Delivered" />
      {collects && <PaidFields value={paid} expected={expected} currency={s.branding.currency} />}
      {late && (
        <>
          <Notice tone="warn">This delivery is late. Say why.</Notice>
          <ReasonSelect reasons={reasons} value={reasonId} onChange={setReasonId} />
          <Textarea label="Note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </>
      )}
    </FormDialog>
  );
}

function FailDialog(p: Props) {
  const { busy, error, setError, post } = useStep(p);
  const [reasons, setReasons] = useState<ShipmentReason[]>([]);
  const [reasonId, setReasonId] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => {
    api('/shipment-reasons?kind=failure').then(setReasons, (e) => setError(e.message));
  }, [setError]);
  return (
    <FormDialog title="Delivery failed?" submitLabel="Record failure" danger onClose={p.onClose} onSubmit={() => post('fail', { reasonId, note: text(note) }, 'marked failed')} busy={busy} error={error}>
      <p className="text-sm text-muted">The goods stay with the rider. Next you can try again or return them.</p>
      <ReasonSelect reasons={reasons} value={reasonId} onChange={setReasonId} />
      <Textarea label="Note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}

function DelayDialog({ reasons, ...p }: Props & { reasons: ShipmentReason[] }) {
  const { busy, error, post } = useStep(p);
  const [reasonId, setReasonId] = useState(p.shipment.delayReasonId ?? '');
  const [note, setNote] = useState(p.shipment.delayNote ?? '');
  return (
    <FormDialog title={`Why is ${p.shipment.number} late?`} submitLabel="Save reason" onClose={p.onClose} onSubmit={() => post('delay-reason', { reasonId, note: text(note) }, 'delay reason saved')} busy={busy} error={error}>
      <ReasonSelect reasons={reasons} value={reasonId} onChange={setReasonId} />
      <Textarea label="Note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}

function ReturnDialog(p: Props) {
  const { busy, error, post } = useStep(p);
  const [note, setNote] = useState('');
  return (
    <FormDialog title="Return the goods?" submitLabel="Return goods" onClose={p.onClose} onSubmit={() => post('return', { note: text(note) }, 'returned')} busy={busy} error={error}>
      <p className="text-sm text-muted">Everything goes back to the sender. This can&apos;t be undone.</p>
      <Textarea label="Note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}

const LINK_TEXT = {
  driver: 'The rider opens it on a phone, without signing in, to check the goods, share where they are and hand the goods over.',
  receiver: 'The receiver opens it on a phone, without signing in, to confirm what arrived. That marks it delivered.',
};

export interface Link { url: string; expiresAt: string; sent: boolean | null }
export const makeLink = (shipmentId: string, role: 'driver' | 'receiver', send?: 'sms' | 'email') => api<Link>(`/shipments/${shipmentId}/links`, { method: 'POST', body: { role, send } });

/** The API shows a link only once, when it is made. `made`: a link that was just made elsewhere. */
export function LinkDialog({ role, shipment, onClose, made }: { shipment: Shipment; onClose: () => void; role: 'driver' | 'receiver'; made?: Link }) {
  const s = useSession();
  const { busy, error, run } = useSave();
  const [link, setLink] = useState<Link | undefined>(made);
  const [said, setSaid] = useState('');
  const create = () => run(async () => setLink(await makeLink(shipment.id, role)));
  const own = useRecords<Driver>('/drivers', [role === 'driver' && s.can('drivers.view') ? shipment.driverId : null])[shipment.driverId ?? ''];
  const who = role === 'driver' ? 'rider' : 'receiver';
  // One of our own riders has one page for everything they carry, and it stays the same.
  const page = !!link?.url.includes('/r/');
  const phone = role === 'receiver' ? shipment.receiverPhone : shipment.driverId ? own?.phone : shipment.truckDriverPhone;
  const email = role === 'receiver' ? null : shipment.driverId ? own?.email : shipment.truckDriverEmail;
  const message = role === 'driver'
    ? page ? `${s.branding.name}: ${shipment.number} is on your page, with everything else you carry. Open it once with network, then it also works without: ${link?.url}` : `${s.branding.name}, delivery ${shipment.number}. Open this link, check the goods, and turn on "Share my position" when you leave: ${link?.url}`
    : `${s.branding.name}, delivery ${shipment.number}. Open this link when your goods arrive, count them and confirm: ${link?.url}`;
  const copy = () => navigator.clipboard.writeText(link!.url).then(() => setSaid('Copied.'), () => setSaid('Select the link and copy it.'));
  // Atlas keeps no copy of a link for one delivery, so sending it makes a new one; the one shown changes with it.
  const send = (by: 'sms' | 'email') => run(async () => {
    const next = await makeLink(shipment.id, role, by);
    setLink(next);
    setSaid(next.sent ? `Sent by ${by === 'sms' ? 'SMS' : 'email'}.` : `It couldn't be sent by ${by === 'sms' ? 'SMS' : 'email'}. Copy the link instead.`);
  });

  if (!link)
    return (
      <FormDialog title={`${role === 'driver' ? 'Rider' : 'Receiver'} link for ${shipment.number}`} submitLabel="Create link" onClose={onClose} onSubmit={create} busy={busy} error={error}>
        <p className="text-sm text-muted">{LINK_TEXT[role]}</p>
        {!shipment.driverId && <p className="text-sm text-muted">A new link closes any earlier {who} link for this delivery.</p>}
      </FormDialog>
    );
  return (
    <Dialog open onClose={onClose} title="Link ready" footer={<Button variant="secondary" onClick={onClose}>Done</Button>}>
      {error && <Notice>{error}</Notice>}
      <Notice tone="warn">{page ? <>This is the rider&apos;s own page, with everything they carry. It is the same link every day: send it only to them.</> : <>It isn&apos;t shown again. Anyone with the link can use it, so send it only to the {who}.</>}</Notice>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1"><Input label="Link" readOnly value={link.url} onFocus={(e) => e.target.select()} /></div>
        <Button variant="secondary" icon={<Copy className="h-4 w-4" />} onClick={copy}>Copy</Button>
      </div>
      <p role="status" className="text-sm text-fg">{said || (made?.sent ? 'Sent by email.' : made?.sent === false ? "It couldn't be sent by email. Copy the link instead." : '')} {!page && <span className="text-xs text-muted">Works until {when(link.expiresAt, s.branding.timezone)}.</span>}</p>
      <div className="flex flex-wrap gap-2">
        <Button icon={<MessageCircle className="h-4 w-4" />} onClick={() => whatsapp(phone, message)}>Send from my WhatsApp</Button>
        {role === 'driver' && phone && <Button variant="secondary" icon={<MessageSquareText className="h-4 w-4" />} disabled={busy} onClick={() => send('sms')}>Send by SMS</Button>}
        {role === 'driver' && email && <Button variant="secondary" icon={<Mail className="h-4 w-4" />} disabled={busy} onClick={() => send('email')}>Send by email</Button>}
      </div>
    </Dialog>
  );
}
