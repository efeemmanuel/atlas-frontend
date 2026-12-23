/** Regular services (every so many days or km) and the record of each one done. */
'use client';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, FormDialog, Input, Notice, Select, Skeleton, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, daysBack, exactMoney, num, todayIn } from '@/lib/format';
import { number, text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Schedule, ServiceRecord, Vehicle } from './types';

export function VehicleServicing({ vehicle: v, canManage, onChanged }: { vehicle: Vehicle; canManage: boolean; onChanged: () => void }) {
  const [got, setGot] = useState<{ schedules: Schedule[]; records: ServiceRecord[] }>();
  const [error, setError] = useState('');
  const [open, setOpen] = useState<{ schedule: Schedule | null } | 'record' | null>(null);
  const load = useCallback(
    () => Promise.all([api(`/vehicles/${v.id}/service-schedules`), api(`/vehicles/${v.id}/service-records`)]).then(([schedules, records]) => setGot({ schedules, records }), (e) => setError(e.message)),
    [v.id],
  );
  useEffect(() => {
    load();
  }, [load]);
  if (error) return <Notice>{error}</Notice>;
  if (!got) return <Skeleton className="h-24 w-full" />;
  const overdue = (x: Schedule) => (!!x.nextDueAt && x.nextDueAt < daysBack(0)) || (x.nextDueKm != null && x.nextDueKm <= v.odometerKm);
  const done = () => {
    setOpen(null);
    load();
    onChanged();
  };

  return (
    <div className="space-y-5">
      <section>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-fg">Regular services</h3>
          {canManage && <Button size="sm" variant="secondary" onClick={() => setOpen({ schedule: null })}>Add service</Button>}
        </div>
        <ul className="divide-y divide-line text-sm">
          {got.schedules.map((x) => (
            <li key={x.id} className="flex items-center justify-between gap-3 py-3">
              <span className="min-w-0 text-fg">
                {x.name}
                <span className="block text-xs text-muted">Every {[x.intervalDays && `${num(x.intervalDays)} days`, x.intervalKm && `${num(x.intervalKm)} km`].filter(Boolean).join(' or ')} · next {[x.nextDueAt && day(x.nextDueAt), x.nextDueKm != null && `${num(x.nextDueKm)} km`].filter(Boolean).join(' or ')}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {overdue(x) && <Badge status="overdue">Overdue</Badge>}
                {canManage && <Button size="sm" variant="ghost" aria-label={`Edit ${x.name}`} onClick={() => setOpen({ schedule: x })}>Edit</Button>}
              </span>
            </li>
          ))}
        </ul>
        {!got.schedules.length && <p className="py-3 text-sm text-muted">None yet. Add one, such as an oil change, to be reminded when it&apos;s due.</p>}
      </section>
      <section className="border-t border-line pt-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-fg">Service history</h3>
          {canManage && <Button size="sm" variant="secondary" onClick={() => setOpen('record')}>Record a service</Button>}
        </div>
        <ul className="divide-y divide-line text-sm">
          {got.records.map((r) => (
            <li key={r.id} className="flex justify-between gap-3 py-3">
              <span className="min-w-0 text-fg">{r.workDone}<span className="block text-xs text-muted">{[day(r.servicedAt), `${num(r.odometerKm)} km`, r.workshop].filter(Boolean).join(' · ')}</span></span>
              {r.cost != null && <span className="shrink-0 tabular-nums text-fg">{exactMoney(r.cost, r.currency)}</span>}
            </li>
          ))}
        </ul>
        {!got.records.length && <p className="py-3 text-sm text-muted">No services recorded yet.</p>}
      </section>
      {open === 'record' && <RecordForm vehicle={v} schedules={got.schedules} onClose={() => setOpen(null)} onDone={done} />}
      {open && open !== 'record' && <ScheduleForm vehicle={v} schedule={open.schedule} onClose={() => setOpen(null)} onDone={done} />}
    </div>
  );
}

function ScheduleForm({ vehicle, schedule: x, onClose, onDone }: { vehicle: Vehicle; schedule: Schedule | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { f, bind } = useForm({ name: x?.name ?? '', intervalDays: x?.intervalDays?.toString() ?? '', intervalKm: x?.intervalKm?.toString() ?? '', lastDoneAt: x?.lastDoneAt ?? daysBack(0), lastDoneKm: (x?.lastDoneKm ?? vehicle.odometerKm).toString() });
  const save = () =>
    run(async () => {
      const body = { name: f.name, intervalDays: number(f.intervalDays), intervalKm: number(f.intervalKm), lastDoneAt: f.lastDoneAt, lastDoneKm: Number(f.lastDoneKm) };
      await api(`/vehicles/${vehicle.id}/service-schedules${x ? `/${x.id}` : ''}`, { method: x ? 'PATCH' : 'POST', body });
      toast(`${f.name} saved.`);
      onDone();
    });
  return (
    <FormDialog title={x ? `Edit ${x.name}` : 'Add a regular service'} submitLabel="Save" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <Input label="Name" required maxLength={100} placeholder="Oil change" {...bind('name')} />
      <div className="grid grid-cols-2 gap-4">
        <Input label="Every (days)" type="number" min={1} max={3650} {...bind('intervalDays')} />
        <Input label="Every (km)" type="number" min={1} max={1000000} {...bind('intervalKm')} />
        <Input label="Last done on" type="date" required {...bind('lastDoneAt')} />
        <Input label="Last done at (km)" type="number" required min={0} {...bind('lastDoneKm')} />
      </div>
      <p className="text-xs text-muted">Fill in days, km or both. With both, whichever comes first counts.</p>
    </FormDialog>
  );
}

function RecordForm({ vehicle, schedules, onClose, onDone }: { vehicle: Vehicle; schedules: Schedule[]; onClose: () => void; onDone: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const today = todayIn(s.branding.timezone);
  const { f, bind } = useForm({ scheduleId: '', servicedAt: today, odometerKm: vehicle.odometerKm.toString(), workDone: '', workshop: '', cost: '' });
  const save = () =>
    run(async () => {
      await api(`/vehicles/${vehicle.id}/service-records`, { method: 'POST', body: { scheduleId: text(f.scheduleId), servicedAt: f.servicedAt, odometerKm: Number(f.odometerKm), workDone: f.workDone, workshop: text(f.workshop), cost: number(f.cost) } });
      toast('Service recorded.');
      onDone();
    });
  return (
    <FormDialog title="Record a service" submitLabel="Record service" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      {schedules.length > 0 && (
        <Select label="Completes" help="Moves its next due date on" {...bind('scheduleId')}>
          <option value="">No regular service</option>
          {schedules.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </Select>
      )}
      <div className="grid grid-cols-2 gap-4">
        <Input label="Date" type="date" required max={today} {...bind('servicedAt')} />
        <Input label="Odometer (km)" type="number" required min={0} {...bind('odometerKm')} />
      </div>
      <Textarea label="Work done" required maxLength={1000} {...bind('workDone')} />
      <div className="grid grid-cols-2 gap-4">
        <Input label="Workshop" maxLength={150} {...bind('workshop')} />
        <Input label={`Cost (${s.branding.currency})`} type="number" min={0} step="0.01" {...bind('cost')} />
      </div>
    </FormDialog>
  );
}
