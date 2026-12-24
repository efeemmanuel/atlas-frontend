/** Departments and teams: who heads them, who is in them. */
'use client';
import { MoreVertical, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { Avatar, Button, Confirm, EmptyState, FormDrawer, Input, ListSelect, Menu, MenuItem, Notice, Panel, Skeleton, Textarea, useToast, type Option } from '@/components/ui';
import { api } from '@/lib/api';
import { text, useForm, useSave } from '@/lib/records';
import { PersonSelect } from './bits';
import { Department, Places, Team } from './types';
import { useWorkplace } from './workplace';

type Editing = { kind: 'department'; row: Department | null } | { kind: 'team'; row: Team | null };

export function DepartmentsView({ places, onSaved, onPick }: { places?: Places; onSaved: (p: Places) => void; onPick: (f: { departmentId?: string; teamId?: string }) => void }) {
  const w = useWorkplace();
  const toast = useToast();
  const manages = w.can('staff.manage');
  const [editing, setEditing] = useState<Editing | null>(null);
  const [removing, setRemoving] = useState<Editing | null>(null);
  const { busy, error, setError, run } = useSave();
  if (!places) return <Panel><Skeleton className="h-24 w-full" /></Panel>;
  const remove = () =>
    run(async () => {
      onSaved(await api(`${w.api}/${removing!.kind}s/${removing!.row!.id}`, { method: 'DELETE' }));
      toast(`${removing!.row!.name} deleted.`);
      setRemoving(null);
    });
  const menu = (e: Editing) => manages && (
    <Menu trigger={() => <button className="rounded-ctl p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label={`More for ${e.row!.name}`}><MoreVertical className="h-4 w-4" /></button>}>
      <MenuItem icon={<Pencil />} onClick={() => setEditing(e)}>Edit</MenuItem>
      <MenuItem icon={<Trash2 />} danger onClick={() => { setError(''); setRemoving(e); }}>Delete</MenuItem>
    </Menu>
  );
  const teamCard = (t: Team) => (
    <li key={t.id} className="flex items-start justify-between gap-2 rounded-ctl border border-line px-3 py-2">
      <button type="button" onClick={() => onPick({ teamId: t.id })} className="min-w-0 flex-1 rounded-ctl text-left outline-none focus-visible:ring-2 focus-visible:ring-brand">
        <span className="block truncate text-sm font-medium text-fg">{t.name}</span>
        <span className="block text-xs text-muted">{t.members.length === 1 ? '1 person' : `${t.members.length} people`}{t.lead ? `, led by ${t.lead}` : ''}</span>
        {t.members.length > 0 && <span className="mt-2 flex -space-x-1.5">{t.members.slice(0, 6).map((m) => <span key={m.id} title={m.name} className="rounded-full ring-2 ring-surface"><Avatar name={m.name} size="sm" /></span>)}</span>}
      </button>
      {menu({ kind: 'team', row: t })}
    </li>
  );
  const loose = places.teams.filter((t) => !t.departmentId);

  return (
    <div className="space-y-5">
      {manages && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setEditing({ kind: 'team', row: null })}>Add team</Button>
          <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing({ kind: 'department', row: null })}>Add department</Button>
        </div>
      )}
      {!places.departments.length && !places.teams.length && <Panel><EmptyState title="No departments yet">{manages ? 'Add one, such as Operations or Finance, then place your people in it.' : 'They show here once someone adds them.'}</EmptyState></Panel>}
      <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
        {places.departments.map((d) => {
          const teams = places.teams.filter((t) => t.departmentId === d.id);
          return (
            <Panel key={d.id} title={d.name} action={menu({ kind: 'department', row: d })}>
              {d.description && <p className="mb-3 text-sm text-muted">{d.description}</p>}
              <div className="mb-4 flex items-center gap-3">
                {d.head ? <><Avatar name={d.head} /><span className="min-w-0"><span className="block truncate text-sm font-medium text-fg">{d.head}</span><span className="block text-xs text-muted">Head of department</span></span></> : <span className="text-sm text-muted">No head yet</span>}
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-line pt-3 text-sm">
                <span className="text-fg">{d.people === 1 ? '1 person' : `${d.people} people`}{d.away > 0 && <span className="text-warn">, {d.away} away</span>}</span>
                <Button size="sm" variant="ghost" onClick={() => onPick({ departmentId: d.id })}>See them</Button>
              </div>
              {teams.length > 0 && <ul className="mt-3 space-y-2">{teams.map(teamCard)}</ul>}
            </Panel>
          );
        })}
      </div>
      {loose.length > 0 && <Panel title="Teams across departments"><ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{loose.map(teamCard)}</ul></Panel>}
      {editing?.kind === 'department' && <DepartmentForm row={editing.row} onClose={() => setEditing(null)} onSaved={(p) => { onSaved(p); setEditing(null); }} />}
      {editing?.kind === 'team' && <TeamForm row={editing.row} departments={places.departments} onClose={() => setEditing(null)} onSaved={(p) => { onSaved(p); setEditing(null); }} />}
      <Confirm open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} title={`Delete ${removing?.row?.name}?`} confirmLabel="Delete" danger busy={busy}>
        <p>{removing?.kind === 'team' ? 'The people in it stay; only the team goes.' : 'Its teams stay, without a department.'}</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </div>
  );
}

function DepartmentForm({ row, onClose, onSaved }: { row: Department | null; onClose: () => void; onSaved: (p: Places) => void }) {
  const w = useWorkplace();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { f, bind, dirty } = useForm({ name: row?.name ?? '', description: row?.description ?? '' });
  const [head, setHead] = useState<Option | null>(row?.headId ? { id: row.headId, label: row.head ?? '' } : null);
  const save = () =>
    run(async () => {
      onSaved(await api(`${w.api}/departments${row ? `/${row.id}` : ''}`, { method: row ? 'PUT' : 'POST', body: { name: f.name, description: text(f.description), headId: head?.id ?? null } }));
      toast(`${f.name} saved.`);
    });
  return (
    <FormDrawer title={row ? `Edit ${row.name}` : 'Add department'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty || (head?.id ?? null) !== (row?.headId ?? null)}>
      <Input label="Name" required maxLength={80} placeholder="Operations" {...bind('name')} />
      <Textarea label="What it does" rows={3} maxLength={300} {...bind('description')} />
      <PersonSelect me label="Head of department" none="Nobody yet" value={head} onChange={setHead} />
    </FormDrawer>
  );
}

function TeamForm({ row, departments, onClose, onSaved }: { row: Team | null; departments: Department[]; onClose: () => void; onSaved: (p: Places) => void }) {
  const w = useWorkplace();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { f, set, bind, dirty } = useForm({ name: row?.name ?? '', description: row?.description ?? '', departmentId: row?.departmentId ?? '', members: row?.members ?? [] });
  const [lead, setLead] = useState<Option | null>(row?.leadId ? { id: row.leadId, label: row.lead ?? '' } : null);
  const save = () =>
    run(async () => {
      onSaved(await api(`${w.api}/teams${row ? `/${row.id}` : ''}`, { method: row ? 'PUT' : 'POST', body: { name: f.name, description: text(f.description), departmentId: f.departmentId || null, leadId: lead?.id ?? null, memberIds: f.members.map((m) => m.id) } }));
      toast(`${f.name} saved.`);
    });
  return (
    <FormDrawer title={row ? `Edit ${row.name}` : 'Add team'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty || (lead?.id ?? null) !== (row?.leadId ?? null)}>
      <Input label="Name" required maxLength={80} placeholder="Night shift" {...bind('name')} />
      <Textarea label="What it does" rows={2} maxLength={300} {...bind('description')} />
      <ListSelect label="Department" none="Across departments" options={departments.map((d) => ({ id: d.id, label: d.name }))} value={f.departmentId} onChange={(departmentId) => set({ departmentId })} />
      <PersonSelect me label="Team lead" none="Nobody yet" value={lead} onChange={setLead} />
      <PersonSelect me label="Add people" value={null} onChange={(o) => o && !f.members.some((m) => m.id === o.id) && set({ members: [...f.members, { id: o.id, name: o.label }] })} />
      {f.members.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {f.members.map((m) => (
            <li key={m.id} className="flex items-center gap-1.5 rounded-full bg-surface-2 py-1 pl-3 pr-1 text-sm text-fg">{m.name}
              <button type="button" aria-label={`Take ${m.name} out`} onClick={() => set({ members: f.members.filter((x) => x.id !== m.id) })} className="rounded-full p-1 text-muted outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-brand"><X className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
    </FormDrawer>
  );
}
