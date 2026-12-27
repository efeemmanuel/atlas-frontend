/** One employee's page: their details, their roles, and stopping or restoring their access. */
'use client';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Confirm, Fact, Facts, FormDialog, FormDrawer, Input, ListSelect, Notice, Panel, RecordPage, Skeleton, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { when, words } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { BranchChoice } from './branch-choice';
import { Assignment, Employee, Role } from './types';

export function EmployeeDetail({ id }: { id: string }) {
  const s = useSession();
  const toast = useToast();
  const [e, setEmployee] = useState<Employee>();
  const [loadError, setLoadError] = useState('');
  const [open, setOpen] = useState<'edit' | 'deactivate' | 'app-off' | null>(null);
  const { busy, error, setError, run } = useSave();
  useEffect(() => {
    api(`/employees/${id}`).then(setEmployee, (x) => setLoadError(x.message));
  }, [id]);

  const change = (action: 'deactivate' | 'reactivate') =>
    run(async () => {
      setEmployee(await api(`/employees/${id}/${action}`, { method: 'POST' }));
      toast(`${e!.fullName} ${action}d.`);
      setOpen(null);
    });
  const appOff = () =>
    run(async () => {
      setEmployee(await api(`/employees/${id}/app-off`, { method: 'POST' }));
      toast(`${e!.fullName} gets codes by email again.`);
      setOpen(null);
    });
  const canStop = !!e && s.can('employees.manage') && !e.isOwner && e.id !== s.user.id;

  return (
    <>
      <RecordPage
        back={{ href: '/employees', label: 'Users and access' }}
        title={e?.fullName ?? 'Employee'}
        badge={e && <><Badge status={e.status}>{words(e.status)}</Badge>{e.isOwner && <Badge tone="brand" dot={false}>Owner</Badge>}</>}
        error={loadError}
        loading={!e}
        actions={
          <>
            {canStop && (e.status === 'deactivated' ? <Button variant="secondary" busy={busy} onClick={() => change('reactivate')}>Reactivate</Button> : <Button variant="ghost" onClick={() => { setError(''); setOpen('deactivate'); }}>Deactivate</Button>)}
            {e && s.can('employees.manage') && <Button onClick={() => setOpen('edit')}>Edit</Button>}
          </>
        }
      >
        {error && !open && <Notice>{error}</Notice>}
        {e && (
          <>
            {e.mustChangePassword && <Notice tone="info">Hasn&apos;t replaced the temporary password yet.</Notice>}
            <Panel title="Details">
              <Facts>
                <Fact label="Email">{e.email}</Fact>
                <Fact label="Phone">{e.phone && <TextLink href={`tel:${e.phone}`}>{e.phone}</TextLink>}</Fact>
                <Fact label="Last sign-in">{e.lastLoginAt ? when(e.lastLoginAt, s.branding.timezone) : 'Never'}</Fact>
                {e.appOnAt && <Fact label="Code at sign-in">From an authenticator app</Fact>}
              </Facts>
              {e.appOnAt && s.can('employees.manage') && e.id !== s.user.id && <div className="mt-4"><Button size="sm" variant="secondary" onClick={() => { setError(''); setOpen('app-off'); }}>They lost their phone</Button></div>}
            </Panel>
            {s.can('employees.view') && <Roles employee={e} />}
          </>
        )}
      </RecordPage>
      {e && open === 'edit' && <EditEmployee employee={e} onClose={() => setOpen(null)} onDone={(x) => { setEmployee(x); setOpen(null); }} />}
      <Confirm open={open === 'app-off'} onClose={() => setOpen(null)} onConfirm={appOff} title={`Take the authenticator app off for ${e?.fullName}?`} confirmLabel="Take it off" busy={busy}>
        <p>Their code comes by email again. Only do this when they asked you themselves. They get a message about it.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
      <Confirm open={open === 'deactivate'} onClose={() => setOpen(null)} onConfirm={() => change('deactivate')} title={`Deactivate ${e?.fullName}?`} confirmLabel="Deactivate" danger busy={busy}>
        <p>They are signed out at once and can&apos;t sign in. Their past work stays, and you can reactivate them later.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </>
  );
}

function EditEmployee({ employee, onClose, onDone }: { employee: Employee; onClose: () => void; onDone: (e: Employee) => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const { f, bind, dirty } = useForm({ fullName: employee.fullName, phone: employee.phone ?? '' });
  const save = () =>
    run(async () => {
      const saved = await api<Employee>(`/employees/${employee.id}`, { method: 'PATCH', body: f }); // a blank phone clears it
      toast(`${saved.fullName} saved.`);
      onDone(saved);
    });
  return (
    <FormDrawer title={`Edit ${employee.fullName}`} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty={dirty}>
      <Input label="Full name" required maxLength={150} {...bind('fullName')} />
      <Input label="Phone" type="tel" maxLength={25} {...bind('phone')} />
      <Input label="Email" disabled value={employee.email} help="The sign-in email can't be changed" />
    </FormDrawer>
  );
}

function Roles({ employee }: { employee: Employee }) {
  const s = useSession();
  const [given, setGiven] = useState<Assignment[]>();
  const [error, setError] = useState('');
  const [open, setOpen] = useState<Assignment | 'new' | null>(null);
  const [removing, setRemoving] = useState<Assignment | null>(null);
  const toast = useToast();
  const removal = useSave();
  const load = useCallback(() => api(`/employees/${employee.id}/roles`).then(setGiven, (e) => setError(e.message)), [employee.id]);
  useEffect(() => {
    load();
  }, [load]);
  const canManage = s.can('roles.manage');
  const done = () => {
    setOpen(null);
    setRemoving(null);
    // Your own menu and buttons depend on your roles, so start again with the new ones.
    if (employee.id === s.user.id) window.location.reload();
    else load();
  };
  const remove = () =>
    removal.run(async () => {
      await api(`/employees/${employee.id}/roles/${removing!.id}`, { method: 'DELETE' });
      toast(`${removing!.roleName} removed.`);
      done();
    });
  const where = (a: Assignment) => (a.scopeType === 'tenant' ? 'All branches' : a.branchIds.map((id) => s.branches.find((b) => b.id === id)?.name ?? 'Another branch').join(', '));

  return (
    <Panel title="Roles" action={canManage && given && <Button size="sm" variant="secondary" onClick={() => setOpen('new')}>Give a role</Button>}>
      {error && <Notice>{error}</Notice>}
      {!given && !error && <Skeleton className="mt-3 h-12 w-full" />}
      {given?.length === 0 && <p className="py-3 text-sm text-muted">No roles, so they can sign in but won&apos;t see anything.</p>}
      <ul className="divide-y divide-line text-sm">
        {given?.map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-3 py-3">
            <span className="min-w-0 text-fg">{a.roleName}{<span className="block text-xs text-muted">{where(a)}</span>}</span>
            {canManage && (
              <span className="flex shrink-0">
                {(s.branches.length > 1 || a.scopeType === 'branches') && <Button size="sm" variant="ghost" aria-label={`Change branches for ${a.roleName}`} onClick={() => setOpen(a)}>Branches</Button>}
                <Button size="sm" variant="ghost" aria-label={`Remove ${a.roleName}`} onClick={() => { removal.setError(''); setRemoving(a); }}>Remove</Button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {open && given && <GiveRole employee={employee} given={given} current={open === 'new' ? null : open} onClose={() => setOpen(null)} onDone={done} />}
      <Confirm open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} title={`Remove ${removing?.roleName}?`} confirmLabel="Remove role" danger busy={removal.busy}>
        <p>{employee.fullName} loses what this role allows straight away.</p>
        {removal.error && <div className="mt-3"><Notice>{removal.error}</Notice></div>}
      </Confirm>
    </Panel>
  );
}

function GiveRole({ employee, given, current, onClose, onDone }: { employee: Employee; given: Assignment[]; current: Assignment | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const [roles, setRoles] = useState<Role[]>([]);
  const [roleId, setRoleId] = useState('');
  const [branchIds, setBranchIds] = useState<string[] | null>(current?.scopeType === 'branches' ? current.branchIds : null);
  useEffect(() => {
    if (!current) api('/roles').then(setRoles, (e) => setError(e.message));
  }, [current, setError]);
  const free = roles.filter((r) => !given.some((a) => a.roleId === r.id));
  const save = () =>
    run(async () => {
      const scope = { scopeType: branchIds ? 'branches' : 'tenant', branchIds: branchIds ?? [] };
      if (current) await api(`/employees/${employee.id}/roles/${current.id}`, { method: 'PATCH', body: scope });
      else await api(`/employees/${employee.id}/roles`, { method: 'POST', body: { roleId, ...scope } });
      toast(current ? 'Branches changed.' : 'Role given.');
      onDone();
    });
  return (
    <FormDialog title={current ? `Where ${current.roleName} applies` : `Give ${employee.fullName} a role`} submitLabel={current ? 'Save' : 'Give role'} onClose={onClose} onSubmit={save} busy={busy} error={error}>
      {!current && (
        <ListSelect label="Role" required options={free.map((r) => ({ id: r.id, label: r.name }))} value={roleId} onChange={setRoleId} help={roles.length && !free.length ? 'They already have every role' : undefined} />
      )}
      <BranchChoice value={branchIds} onChange={setBranchIds} />
    </FormDialog>
  );
}
