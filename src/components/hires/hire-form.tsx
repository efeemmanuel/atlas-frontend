/** Giving a vehicle out: which one, to whom, and what they pay. The payment days beside it come from the API. */
'use client';
import { useState } from 'react';
import { ChoiceCards, Fact, Facts, FormPage, FormSection, Input, Notice, Option, Panel, SearchSelect, Select, Textarea, useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { day, exactMoney, todayIn, words } from '@/lib/format';
import { useForm, useSave, useWorkedOut } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Every, FullHire } from './types';

interface Preview { currency: string; days: string[]; owed: number; count: number | null; total: number | null }
interface AVehicle { id: string; registrationNumber: string; type: string; assigned?: { id: string; name: string } | null; given?: { name: string } | null }
type VehicleOption = Option & { driver?: Option | null };
const toVehicle = (v: AVehicle): VehicleOption => ({ id: v.id, label: v.registrationNumber, note: v.given ? `Given out to ${v.given.name}` : v.assigned ? `${words(v.type)} · with ${v.assigned.name}` : words(v.type), driver: v.assigned && { id: v.assigned.id, label: v.assigned.name } });

export interface From { vehicle?: Option | null; driver?: Option | null; client?: Option | null }
export function HireForm({ from, onClose, onSaved }: { from: From; onClose: () => void; onSaved: (id: string) => void }) {
  const s = useSession();
  const toast = useToast();
  const today = todayIn(s.branding.timezone);
  const clients = s.moduleOn('customers') && s.can('partners.view'), drivers = s.can('drivers.view');
  const { busy, error, setError, run } = useSave();
  /** The API's words when the driver has another vehicle: asked before moving them. */
  const [has, setHas] = useState('');
  const { f, set, bind, dirty } = useForm({
    vehicle: (from.vehicle ?? null) as VehicleOption | null, to: from.client || !drivers ? 'client' : 'driver', client: from.client ?? null, driver: from.driver ?? null,
    startsOn: today, firstDueOn: '', endsOn: '', every: 'week' as Every, amount: '', note: '',
  });
  const client = f.to === 'client';
  const agreed = { startsOn: f.startsOn, firstDueOn: f.firstDueOn, every: f.every, amount: Number(f.amount), ...(f.endsOn && { endsOn: f.endsOn }) };
  const { data: p, error: wrong } = useWorkedOut<Preview>('/hires/preview', f.startsOn && f.firstDueOn && agreed.amount > 0 ? agreed : null);

  const save = () => run(async () => {
    try {
      const h = await api<FullHire>('/hires', { method: 'POST', body: { ...agreed, vehicleId: f.vehicle?.id, ...(client && { customerPartnerId: f.client?.id }), ...(f.driver && { driverId: f.driver.id }), ...(has && { move: true }), ...(f.note.trim() && { note: f.note }) } });
      toast(`${h.vehicle} is with ${h.who}.`);
      onSaved(h.id);
    } catch (e) {
      if (!has && e instanceof ApiError && e.code === 'DRIVER_HAS_VEHICLE') return setHas(e.message);
      throw e;
    }
  });
  const change = (c: Partial<typeof f>) => { set(c); setHas(''); setError(''); };
  const cur = s.branding.currency;
  const summary = (
    <Panel title="What it comes to">
      {wrong ? <Notice>{wrong}</Notice> : !p ? <p className="text-sm text-muted">Fill in what they pay and from when, and the payment days show here.</p> : (
        <Facts>
          <Fact label="Payment days">{p.days.map(day).join(', ')}{(p.count === null || p.count > p.days.length) && ' and so on'}</Fact>
          <Fact label="How many">{p.count ?? 'Until it comes back'}</Fact>
          <Fact label="In all">{p.total !== null && exactMoney(p.total, p.currency)}</Fact>
          <Fact label="Owed as soon as you save">{p.owed > 0 && exactMoney(p.owed, p.currency)}</Fact>
        </Facts>
      )}
    </Panel>
  );

  return (
    <FormPage back={{ href: '/vehicles/given-out', label: 'Given out' }} title="Give out a vehicle" onClose={onClose} onSubmit={save} submitLabel={has ? 'Move them and give it out' : 'Give it out'} busy={busy} error={error} dirty={dirty} summary={summary}>
      <FormSection title="Who gets which vehicle">
        <SearchSelect label="Vehicle" required placeholder="Search registration, make or model" empty="No vehicles yet." value={f.vehicle} onChange={(vehicle) => change({ vehicle, ...(vehicle?.driver && !f.driver && { driver: vehicle.driver }) })} url={(q) => `/vehicles?status=active&q=${q}`} toOption={toVehicle} />
        {clients && drivers && <ChoiceCards label="Who gets it" value={f.to} onChange={(to) => change({ to })} items={[
          { value: 'driver', label: 'A driver', about: 'They use it for their own jobs and pay you for it.' },
          { value: 'client', label: 'A client', about: 'A business has it for some days, weeks or months.' },
        ]} />}
        {client && <SearchSelect label="Client" required placeholder="Search name or code" empty="No customers yet." value={f.client} onChange={(c) => change({ client: c })} url={(q) => `/partners?role=customer&status=active&q=${q}`} toOption={(c: { id: string; name: string; code: string }) => ({ id: c.id, label: c.name, note: c.code })} />}
        {drivers && <SearchSelect label={client ? 'Who drives it for them (optional)' : 'Driver'} required={!client} none={client ? 'Nobody you know of' : undefined} placeholder="Search name, code or phone" empty="No active drivers yet." value={f.driver} onChange={(driver) => change({ driver })} url={(q) => `/drivers?status=active&q=${q}`} toOption={(d: { id: string; fullName: string; code: string; assigned?: { registration: string } | null }) => ({ id: d.id, label: d.fullName, note: d.assigned ? `Has ${d.assigned.registration}` : d.code })} />}
        {has && <Notice tone="warn" title={has}>If you go on, they give that one back.</Notice>}
      </FormSection>
      <FormSection title="What they pay">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={`Amount (${cur})`} type="number" required min={0.01} step="0.01" inputMode="decimal" placeholder="25000" {...bind('amount')} />
          <Select label="How often" {...bind('every')}><option value="day">Every day</option><option value="week">Every week</option><option value="month">Every month</option></Select>
          <Input label="It goes out on" type="date" required max={today} {...bind('startsOn')} />
          <Input label="First payment day" type="date" required min={f.startsOn} help="The next ones follow by themselves." {...bind('firstDueOn')} />
          <Input label="Should be back on (optional)" type="date" min={f.firstDueOn || f.startsOn} help="Empty: until you write down that it came back." {...bind('endsOn')} />
        </div>
        <Textarea label="Note (optional)" rows={2} maxLength={1000} placeholder="What you agreed about fuel, repairs or damage" {...bind('note')} />
      </FormSection>
      <div className="lg:hidden">{summary}</div>
    </FormPage>
  );
}
