/**
 * Add, edit or read a role on its own page: its name and the permissions it gives, grouped by area.
 * For a business's roles, and (with `at`) for the roles of the people who run Atlas.
 */
'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button, Checkbox, Confirm, FormPage, Input, Notice, RecordPage, SearchBox, Skeleton, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useForm, useSave } from '@/lib/records';
import { Role } from './types';

interface Area { area: string; permissions: { key: string; name: string; description: string }[] }
/** Whose roles: where they live, and what the person looking may do with them. */
export interface RolesAt {
  /** The page of the list; also the address on the API. */
  path: string;
  permissions: string;
  edit: boolean;
  remove: boolean;
  /** Where people are given a role. */
  given: string;
  example: string;
  /** Set when a person can only tick what they have themselves. */
  mine?: string[];
}

/** Loads the role first, so the form starts from what is saved. */
export function RolePage({ id, at }: { id: string; at: RolesAt }) {
  const router = useRouter();
  const [role, setRole] = useState<Role>();
  const [error, setError] = useState('');
  useEffect(() => {
    api(`${at.path}/${id}`).then(setRole, (e) => setError(e.message));
  }, [id, at.path]);
  if (!role) return <RecordPage back={{ href: at.path, label: 'Roles' }} title="Role" error={error} loading />;
  return <RoleForm role={role} at={at} onClose={() => router.push(at.path)} onDone={() => router.replace(at.path)} />;
}

const viewOf = (key: string) => `${key.split('.')[0]}.view`;

export function RoleForm({ role, at, onClose, onDone }: { role: Role | null; at: RolesAt; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const removal = useSave();
  const [deleting, setDeleting] = useState(false);
  const [find, setFind] = useState('');
  const [areas, setAreas] = useState<Area[]>();
  const [loadError, setLoadError] = useState('');
  const { f, set, bind, dirty } = useForm({ name: role?.name ?? '', description: role?.description ?? '', permissions: role?.permissions ?? [] });
  const outOfReach = (key: string) => !!at.mine && !at.mine.includes(key);
  const readOnly = !at.edit || !!role?.isSystem || !!role?.permissions.some(outOfReach);
  useEffect(() => {
    api(at.permissions).then(setAreas, (e) => setLoadError(e.message));
  }, [at.permissions]);

  const shown = areas?.flatMap((a) => a.permissions.map((p) => p.key)) ?? [];
  // Search looks at the area, the names and the descriptions; a matching area shows whole.
  const word = find.trim().toLowerCase();
  const matching = (areas ?? [])
    .map((a) => (a.area.toLowerCase().includes(word) ? a : { ...a, permissions: a.permissions.filter((p) => `${p.name} ${p.description}`.toLowerCase().includes(word)) }))
    .filter((a) => a.permissions.length);
  const hidden = areas ? f.permissions.filter((k) => !shown.includes(k)).length : 0;
  /** Doing something on a screen needs seeing it, so "view" goes on with the others, and they go off with it. */
  const toggle = (key: string, on: boolean) => {
    const view = viewOf(key);
    if (on) set({ permissions: [...new Set([...f.permissions, key, ...(shown.includes(view) ? [view] : [])])] });
    else set({ permissions: f.permissions.filter((k) => k !== key && !(key === view && viewOf(k) === view)) });
  };
  const toggleArea = (keys: string[], on: boolean) => set({ permissions: on ? [...new Set([...f.permissions, ...keys])] : f.permissions.filter((k) => !keys.includes(k)) });

  const save = () =>
    run(async () => {
      if (!f.permissions.length) throw new Error('Tick at least one permission.');
      await api(role ? `${at.path}/${role.id}` : at.path, { method: role ? 'PATCH' : 'POST', body: f });
      toast(role ? `${f.name} saved. It applies to everyone with this role.` : `${f.name} added. Give it to people on the ${at.given} screen.`);
      onDone();
    });
  const remove = () =>
    removal.run(async () => {
      await api(`${at.path}/${role!.id}`, { method: 'DELETE' });
      toast(`${role!.name} deleted.`);
      onDone();
    });

  return (
    <>
      <FormPage
        back={{ href: at.path, label: 'Roles' }}
        title={role ? role.name : 'Add role'}
        submitLabel={role ? 'Save' : 'Add role'}
        onClose={onClose}
        onSubmit={save}
        busy={busy}
        error={error || loadError}
        dirty={dirty}
        readOnly={readOnly}
        actions={role && !role.isSystem && at.remove && !role.permissions.some(outOfReach) && <Button variant="ghost" onClick={() => { removal.setError(''); setDeleting(true); }}>Delete</Button>}
      >
        {role?.isSystem && <Notice tone="info">This role always has every permission and can&apos;t be changed.</Notice>}
        {at.edit && !role?.isSystem && role?.permissions.some(outOfReach) && <Notice tone="info">This role can do things you can&apos;t, so someone with more access has to change it.</Notice>}
        <Input label="Name" required maxLength={80} placeholder={at.example} {...bind('name')} />
        <Input label="Description" maxLength={300} {...bind('description')} />
        {areas && (
          <div className="flex flex-wrap items-end justify-between gap-3 border-t border-line pt-4">
            <div>
              <h2 className="text-sm font-semibold text-fg">What this role can do</h2>
              <p className="text-xs text-muted" role="status">{shown.filter((k) => f.permissions.includes(k)).length} of {shown.length} ticked</p>
            </div>
            <div className="w-full sm:w-72"><SearchBox value={find} onChange={setFind} placeholder="Find a permission" /></div>
          </div>
        )}
        {areas && !matching.length && <p className="text-sm text-muted">No permission matches “{find}”.</p>}
        {!areas && !loadError && <Skeleton className="h-40 w-full" />}
        <div className="grid items-start gap-4 md:grid-cols-2">
          {matching.map(({ area, permissions }) => {
            const keys = permissions.map((p) => p.key).filter((k) => !outOfReach(k));
            const all = keys.length > 0 && keys.every((k) => f.permissions.includes(k));
            return (
              <section key={area} aria-label={area} className="rounded-ctl border border-line p-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-fg">{area}</h3>
                  {!readOnly && keys.length > 1 && <Button size="sm" variant="ghost" aria-label={`${all ? 'Clear' : 'Tick all'}: ${area}`} onClick={() => toggleArea(keys, !all)}>{all ? 'Clear' : 'Tick all'}</Button>}
                </div>
                <div className="space-y-2.5">
                  {permissions.map((p) => <Checkbox key={p.key} disabled={outOfReach(p.key)} label={p.name} help={p.description} checked={f.permissions.includes(p.key)} onChange={(e) => toggle(p.key, e.target.checked)} />)}
                </div>
              </section>
            );
          })}
        </div>
        {hidden > 0 && !role?.isSystem && <p className="text-xs text-muted">{hidden === 1 ? '1 more permission belongs' : `${hidden} more permissions belong`} to modules that are switched off. The role keeps {hidden === 1 ? 'it' : 'them'}.</p>}
      </FormPage>
      <Confirm open={deleting} onClose={() => setDeleting(false)} onConfirm={remove} title={`Delete ${role?.name}?`} confirmLabel="Delete role" danger busy={removal.busy}>
        <p>This can&apos;t be undone.</p>
        {removal.error && <div className="mt-3"><Notice>{removal.error}</Notice></div>}
      </Confirm>
    </>
  );
}
