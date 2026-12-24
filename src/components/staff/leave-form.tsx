/** Asking for leave: the days and what is left show while you choose. */
'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { FormDrawer, Input, Notice, Select, Switch, Textarea, useToast, type Option } from '@/components/ui';
import { api } from '@/lib/api';
import { day, todayIn } from '@/lib/format';
import { text, useDebounced, useForm, useSave } from '@/lib/records';
import { AlsoAway, days, PersonSelect } from './bits';
import { Leave, LeaveSetup, Then } from './types';
import { staffChanged, useWorkplace } from './workplace';

interface Preview { days: number; left: number | null; year: string; backOn: string; others: Then[]; covering: Then[] }

export function LeaveForm({ onClose }: { onClose: () => void }) {
  const w = useWorkplace();
  const router = useRouter();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const setup = useGet<LeaveSetup>(`${w.api}/leave-setup`);
  const types = setup.data?.types.filter((t) => t.active) ?? [];
  const { f, set, bind, dirty } = useForm({ typeId: '', startsOn: '', endsOn: '', reason: '', passWork: true });
  const [relief, setRelief] = useState<Option | null>(null);
  const typeId = f.typeId || types[0]?.id || '';
  const ready = f.startsOn && f.endsOn && f.endsOn >= f.startsOn;
  const look = useDebounced(ready ? `${w.api}/leave/preview?${new URLSearchParams({ from: f.startsOn, to: f.endsOn, ...(typeId && { typeId }) })}` : null);
  const { data: p } = useGet<Preview>(look);
  const save = () =>
    run(async () => {
      const made = await api<Leave>(`${w.api}/leave`, { method: 'POST', body: { typeId, startsOn: f.startsOn, endsOn: f.endsOn, reason: text(f.reason), reliefId: relief?.id ?? null, passWork: f.passWork } });
      toast(made.status === 'approved' ? 'Your leave is set.' : `Sent${made.waitingFor.length ? ` to ${made.waitingFor[0]}` : ' for approval'}.`);
      staffChanged();
      onClose();
      router.push(`${w.home}/leave/requests/${made.id}`);
    });
  return (
    <FormDrawer title="Ask for leave" submitLabel="Send request" onClose={onClose} onSubmit={save} busy={busy} error={error || setup.error} dirty={dirty}>
      <Select label="Kind of leave" value={typeId} onChange={(e) => set({ typeId: e.target.value })}>{types.map((t) => <option key={t.id} value={t.id}>{t.name}{t.paid ? '' : ' (unpaid)'}</option>)}</Select>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="First day" type="date" required value={f.startsOn} onChange={(e) => set({ startsOn: e.target.value, ...(!f.endsOn || f.endsOn < e.target.value ? { endsOn: e.target.value } : {}) })} />
        <Input label="Last day" type="date" required min={f.startsOn || todayIn(w.timezone)} {...bind('endsOn')} />
      </div>
      {p && (
        <Notice tone={p.left !== null && p.days > p.left ? 'bad' : 'info'} title={p.days ? `${days(p.days)} of leave, back on ${day(p.backOn)}` : 'No working day in those dates'}>
          {p.left === null ? 'This kind of leave has no limit.' : `You have ${days(Math.max(0, p.left))} left in ${p.year}.`} Weekends and public holidays don&apos;t count.
        </Notice>
      )}
      {p && <AlsoAway items={p.others} title="Also away then in your department" />}
      {p && <AlsoAway items={p.covering} title="You said you would take over for" />}
      <PersonSelect label="Who takes over?" none={setup.data?.reliefRequired ? undefined : 'Nobody'} required={setup.data?.reliefRequired} value={relief} onChange={setRelief} help="They are told once your leave is approved" />
      {relief && !w.atlas && <Switch label="Pass my open tasks to them" help="Also new ones that come in. What isn't finished comes back to you afterwards." checked={f.passWork} onChange={(passWork) => set({ passWork })} />}
      <Textarea label="Reason" rows={3} maxLength={500} help="Only those who decide can read this" {...bind('reason')} />
    </FormDrawer>
  );
}
