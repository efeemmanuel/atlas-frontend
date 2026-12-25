/** Scheduled reports: send a download every day, week or month, to yourself and colleagues. */
'use client';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { FormDrawer, Input, MultiChips, Notice, Select, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

export interface Schedule { id: string; name: string; export: string; filters: Record<string, string>; format: 'xlsx' | 'csv'; every: 'day' | 'week' | 'month'; day: number; hour: number; recipients: string[]; active: boolean; nextRunAt: string; lastRunAt: string | null; lastProblem: string | null }

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const hourText = (h: number) => `${String(h).padStart(2, '0')}:00`;
export const whenText = (s: Pick<Schedule, 'every' | 'day' | 'hour'>) =>
  s.every === 'day' ? `Every day at ${hourText(s.hour)}` : s.every === 'week' ? `Every ${DAYS[s.day - 1]} at ${hourText(s.hour)}` : `On day ${s.day} of every month at ${hourText(s.hour)}`;

export function ScheduleForm({ list, title, filters, schedule, onClose, onSaved }: { list: string; title: string; filters?: Record<string, string>; schedule?: Schedule | null; onClose: () => void; onSaved?: () => void }) {
  const s = useSession();
  const toast = useToast();
  const people = useGet<{ data: { id: string; fullName: string; status: string }[] }>(s.can('employees.view') ? '/employees?limit=100&status=active' : null).data?.data ?? [];
  const [f, setF] = useState(() => schedule
    ? { name: schedule.name, every: schedule.every, day: String(schedule.day), hour: String(schedule.hour), format: schedule.format, recipients: schedule.recipients.join(',') }
    : { name: title, every: 'week' as Schedule['every'], day: '1', hour: '8', format: 'xlsx' as Schedule['format'], recipients: s.user.id });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const others = people.filter((p) => p.id !== s.user.id);
  const save = async () => {
    setBusy(true); setError('');
    try {
      const body = { name: f.name, every: f.every, day: f.every === 'day' ? 1 : Number(f.day), hour: Number(f.hour), format: f.format, recipients: f.recipients.split(',').filter(Boolean), ...(schedule ? {} : { export: list, filters: filters ?? {} }) };
      await api(schedule ? `/report-schedules/${schedule.id}` : '/report-schedules', { method: schedule ? 'PATCH' : 'POST', body });
      toast(schedule ? 'Saved' : `${f.name} will be sent ${whenText({ every: f.every, day: Number(f.day), hour: Number(f.hour) }).toLowerCase()}`);
      onSaved?.();
      onClose();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <FormDrawer title={schedule ? `Change ${schedule.name}` : 'Send it regularly'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty submitLabel={schedule ? 'Save' : 'Schedule it'}>
      {!schedule && <Notice tone="info">The file holds this list with the filters on it now, made again each time.</Notice>}
      <Input label="Name" required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <Select label="How often" value={f.every} onChange={(e) => setF({ ...f, every: e.target.value as Schedule['every'], day: '1' })}>
        <option value="day">Every day</option><option value="week">Every week</option><option value="month">Every month</option>
      </Select>
      {f.every === 'week' && (
        <Select label="On" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })}>{DAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</Select>
      )}
      {f.every === 'month' && (
        <Select label="On day" help="Up to the 28th, so every month has it." value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })}>{Array.from({ length: 28 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</Select>
      )}
      <Select label="At" help="In your business's time." value={f.hour} onChange={(e) => setF({ ...f, hour: e.target.value })}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hourText(h)}</option>)}</Select>
      <Select label="File" value={f.format} onChange={(e) => setF({ ...f, format: e.target.value as Schedule['format'] })}>
        <option value="xlsx">Excel</option><option value="csv">CSV</option>
      </Select>
      <div className="space-y-2">
        <p className="text-sm font-medium text-fg">Who gets it</p>
        <MultiChips label="Who gets it" value={f.recipients} onChange={(recipients) => setF({ ...f, recipients })} items={[{ value: s.user.id, label: 'Me' }, ...others.map((p) => ({ value: p.id, label: p.fullName }))]} />
        <p className="text-xs text-muted">Each person gets a file built with their own rights: somebody who may not download this list gets nothing, and you are told. They are told in the app and by email, with a link that works for 30 days.</p>
      </div>
    </FormDrawer>
  );
}
