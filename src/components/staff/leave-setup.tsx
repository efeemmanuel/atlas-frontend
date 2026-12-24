/** The rules of leave: its kinds and days a year, working days, and public holidays. */
'use client';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Badge, Button, DataTable, FormDrawer, Input, MultiChips, Notice, PageHeader, Panel, Skeleton, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { number, useForm, useSave } from '@/lib/records';
import { days } from './bits';
import { LeaveSetup, LeaveType } from './types';
import { useWorkplace } from './workplace';

const WEEK = [['1', 'Monday'], ['2', 'Tuesday'], ['3', 'Wednesday'], ['4', 'Thursday'], ['5', 'Friday'], ['6', 'Saturday'], ['0', 'Sunday']];

export function LeaveSetupPage() {
  const w = useWorkplace();
  const got = useGet<LeaveSetup>(`${w.api}/leave-setup`);
  const [editing, setEditing] = useState<LeaveType | 'new' | null>(null);
  return (
    <div>
      <PageHeader back={{ href: `${w.home}/leave`, label: 'Leave' }} title="Set up leave" subtitle="Kinds of leave, working days and public holidays" />
      {got.error && <Notice>{got.error}</Notice>}
      {!got.data && !got.error && <Panel><Skeleton className="h-40 w-full" /></Panel>}
      {got.data && (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <Panel title="Kinds of leave" pad={false} action={<Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add</Button>}>
            <DataTable rows={got.data.types} rowKey={(t) => t.id} onRowClick={setEditing} columns={[
              { key: 'name', header: 'Kind', cell: (t) => <span className="font-medium">{t.name}</span> },
              { key: 'days', header: 'A year', cell: (t) => (t.daysPerYear === null ? 'No limit' : days(t.daysPerYear)) },
              { key: 'paid', header: 'Paid', cell: (t) => (t.paid ? 'Yes' : 'No') },
              { key: 'active', header: 'Status', cell: (t) => <Badge tone={t.active ? 'ok' : 'neutral'}>{t.active ? 'In use' : 'Off'}</Badge> },
            ]} />
          </Panel>
          <Rules key={JSON.stringify([got.data.workDays, got.data.holidays, got.data.reliefRequired])} setup={got.data} onSaved={got.set} />
        </div>
      )}
      {editing && <TypeForm row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={(s) => { got.set(s); setEditing(null); }} />}
    </div>
  );
}

function Rules({ setup, onSaved }: { setup: LeaveSetup; onSaved: (s: LeaveSetup) => void }) {
  const w = useWorkplace();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { f, set, dirty } = useForm({ workDays: setup.workDays.join(','), holidays: setup.holidays, reliefRequired: setup.reliefRequired });
  const save = () =>
    run(async () => {
      onSaved(await api(`${w.api}/leave-setup`, { method: 'PUT', body: { workDays: f.workDays ? f.workDays.split(',').map(Number) : [], holidays: f.holidays, reliefRequired: f.reliefRequired } }));
      toast('Leave rules saved.');
    });
  const change = (i: number, c: object) => set({ holidays: f.holidays.map((h, n) => (n === i ? { ...h, ...c } : h)) });
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }}>
      <Panel title="Working days and holidays">
        <div className="space-y-6">
          <div className="space-y-2"><p className="text-sm font-medium text-fg">Working days</p><MultiChips label="Working days" value={f.workDays} onChange={(workDays) => set({ workDays })} items={WEEK.map(([value, label]) => ({ value, label }))} /><p className="text-xs text-muted">Only these count as leave.</p></div>
          <Switch label="Somebody must always take over" help="Nobody can ask for leave without choosing who" checked={f.reliefRequired} onChange={(reliefRequired) => set({ reliefRequired })} />
          <div className="space-y-3">
            <p className="text-sm font-medium text-fg">Public holidays</p>
            {!f.holidays.length && <p className="text-sm text-muted">None yet. They don&apos;t count as leave.</p>}
            {f.holidays.map((h, i) => (
              <div key={i} className="grid grid-cols-[1fr_auto] items-end gap-2 sm:grid-cols-[10rem_1fr_auto]">
                <Input label="Date" type="date" required value={h.date} onChange={(e) => change(i, { date: e.target.value })} />
                <div className="col-span-1 row-start-2 sm:row-start-auto"><Input label="Holiday" required maxLength={60} value={h.name} onChange={(e) => change(i, { name: e.target.value })} /></div>
                <Button variant="ghost" aria-label={`Remove ${h.name || 'holiday'}`} onClick={() => set({ holidays: f.holidays.filter((_, n) => n !== i) })}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
            <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => set({ holidays: [...f.holidays, { date: '', name: '' }] })}>Add a holiday</Button>
          </div>
          {error && <Notice>{error}</Notice>}
          <div className="flex justify-end"><Button type="submit" busy={busy} disabled={!dirty}>Save</Button></div>
        </div>
      </Panel>
    </form>
  );
}

function TypeForm({ row, onClose, onSaved }: { row: LeaveType | null; onClose: () => void; onSaved: (s: LeaveSetup) => void }) {
  const w = useWorkplace();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { f, set, bind, dirty } = useForm({ name: row?.name ?? '', daysPerYear: row?.daysPerYear == null ? '' : String(row.daysPerYear), limited: !row || row.daysPerYear !== null, paid: row?.paid ?? true, active: row?.active ?? true });
  const save = () =>
    run(async () => {
      onSaved(await api(`${w.api}/leave-types${row ? `/${row.id}` : ''}`, { method: row ? 'PUT' : 'POST', body: { name: f.name, daysPerYear: f.limited ? number(f.daysPerYear) : null, paid: f.paid, active: f.active } }));
      toast(`${f.name} saved.`);
    });
  return (
    <FormDrawer title={row ? `Edit ${row.name}` : 'Add a kind of leave'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}>
      <Input label="Name" required maxLength={60} placeholder="Study leave" {...bind('name')} />
      <Switch label="A set number of days a year" help="Off means no limit" checked={f.limited} onChange={(limited) => set({ limited })} />
      {f.limited && <Input label="Working days a year" type="number" required min={0} max={366} {...bind('daysPerYear')} />}
      <Switch label="Paid" checked={f.paid} onChange={(paid) => set({ paid })} />
      {row && <Switch label="In use" help="Off hides it from new requests. Leave already taken stays." checked={f.active} onChange={(active) => set({ active })} />}
    </FormDrawer>
  );
}
