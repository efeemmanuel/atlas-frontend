/**
 * Add, edit or read a role on its own page: its name and the permissions it gives, grouped by area.
 * For a business's roles, and (with `at`) for the roles of the people who run Atlas.
 */
'use client';
import { Copy, Eye, FileDown, LockKeyhole, Pencil, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ReactNode, useEffect, useState } from 'react';
import { Button, Checkbox, Confirm, FormPage, Input, Menu, MenuItem, Notice, RecordPage, SearchBox, Segmented, Skeleton, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useForm, useSave } from '@/lib/records';
import { Role } from './types';

type Level = 'see' | 'change' | 'approve' | 'file';
interface Permission { key: string; name: string; description: string; level: Level; needs?: string[] }
interface Area { area: string; permissions: Permission[] }
const LEVELS: { level: Level; title: string; icon: ReactNode }[] = [
  { level: 'see', title: 'See', icon: <Eye /> },
  { level: 'change', title: 'Add and change', icon: <Pencil /> },
  { level: 'approve', title: 'Approve and check', icon: <ShieldCheck /> },
  { level: 'file', title: 'Files in and out', icon: <FileDown /> },
];
const PRIVATE = 'Private details';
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
  /** Set for single permissions a person can't hand out because they don't have them. */
  cantGive?: (key: string) => boolean;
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
  const [others, setOthers] = useState<Role[]>([]);
  const [loadError, setLoadError] = useState('');
  const { f, set, bind, dirty } = useForm({ name: role?.name ?? '', description: role?.description ?? '', permissions: role?.permissions ?? [] });
  const outOfReach = (key: string) => !!at.mine && !at.mine.includes(key);
  const readOnly = !at.edit || !!role?.isSystem || !!role?.permissions.some(outOfReach);
  useEffect(() => {
    api(at.permissions).then(setAreas, (e) => setLoadError(e.message));
  }, [at.permissions]);
  useEffect(() => {
    // To start a new role from one that is nearly right.
    if (!role) api<Role[]>(at.path).then((r) => setOthers(r.filter((x) => !x.isSystem)), () => null);
  }, [role, at.path]);

  const shown = areas?.flatMap((a) => a.permissions.map((p) => p.key)) ?? [];
  // Search looks at the area, the names and the descriptions; a matching area shows whole.
  const word = find.trim().toLowerCase();
  const matching = (areas ?? [])
    .map((a) => (a.area.toLowerCase().includes(word) ? a : { ...a, permissions: a.permissions.filter((p) => `${p.name} ${p.description}`.toLowerCase().includes(word)) }))
    .filter((a) => a.permissions.length)
    .sort((a, b) => Number(b.area === PRIVATE) - Number(a.area === PRIVATE)); // what a role may see at all comes first
  const hidden = areas ? f.permissions.filter((k) => !shown.includes(k)).length : 0;
  /** Doing something on a screen needs seeing it, so "view" goes on with the others, and they go off with it. */
  const everything = areas?.flatMap((a) => a.permissions) ?? [];
  const needsOf = (key: string) => [viewOf(key), ...(everything.find((p) => p.key === key)?.needs ?? [])].filter((k) => k !== key && shown.includes(k));
  const locked = (key: string) => outOfReach(key) || (!!at.cantGive?.(key) && !f.permissions.includes(key));
  const add = (keys: string[]) => {
    const all = new Set([...f.permissions, ...keys.filter((k) => !needsOf(k).some(locked))]);
    for (const k of all) needsOf(k).forEach((n) => all.add(n)); // also what the added ones need
    set({ permissions: [...all] });
  };
  const drop = (keys: string[]) => {
    const gone = new Set(keys);
    for (let n = -1; n !== gone.size; ) {
      n = gone.size;
      f.permissions.forEach((k) => needsOf(k).some((x) => gone.has(x)) && gone.add(k));
    }
    set({ permissions: f.permissions.filter((k) => !gone.has(k)) });
  };
  const toggle = (key: string, on: boolean) => (on ? add([key]) : drop([key]));
  const pick = (keys: string[], see: string[], choice: string) => {
    if (choice === 'none') drop(keys);
    else if (choice === 'all') add(keys);
    else set({ permissions: [...new Set([...f.permissions.filter((k) => !keys.includes(k)), ...see])] });
  };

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

  const tick = (p: Permission) => <Checkbox key={p.key} disabled={locked(p.key)} label={p.name} help={locked(p.key) && !readOnly ? `${p.description} You can't give this, because you don't have it.` : p.description} checked={f.permissions.includes(p.key)} onChange={(e) => toggle(p.key, e.target.checked)} />;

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
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              {others.length > 0 && (
                <Menu align="left" trigger={() => <Button variant="secondary" icon={<Copy className="h-4 w-4" />}>Copy from a role</Button>}>
                  {others.map((r) => <MenuItem key={r.id} onClick={() => set({ permissions: r.permissions.filter((k) => !locked(k)) })}>{r.name}</MenuItem>)}
                </Menu>
              )}
              <div className="min-w-0 flex-1 sm:w-72"><SearchBox value={find} onChange={setFind} placeholder="Find a permission" /></div>
            </div>
          </div>
        )}
        {areas && !matching.length && <p className="text-sm text-muted">No permission matches “{find}”.</p>}
        {!areas && !loadError && <Skeleton className="h-40 w-full" />}
        <div className="gap-4 md:columns-2">
          {matching.map(({ area, permissions }) => {
            const keys = permissions.map((p) => p.key).filter((k) => !locked(k));
            const see = permissions.filter((p) => p.level === 'see').map((p) => p.key).filter((k) => !locked(k));
            const on = permissions.filter((p) => f.permissions.includes(p.key)).length;
            const has = (list: string[]) => list.length > 0 && list.every((k) => f.permissions.includes(k));
            const now = on === 0 ? 'none' : has(keys) ? 'all' : on === see.length && has(see) ? 'see' : 'some';
            const secret = area === PRIVATE;
            return (
              <section key={area} aria-label={area} className={`mb-4 break-inside-avoid rounded-ctl border p-4 ${secret ? 'border-brand bg-brand-soft [column-span:all]' : 'border-line'}`}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-fg">{secret && <LockKeyhole className="h-4 w-4" />}{area}<span className="text-xs font-normal text-muted">{on} of {permissions.length}</span></h3>
                  {!readOnly && !word && keys.length > 1 && (
                    <Segmented
                      label={`${area}: how much`}
                      value={now as string}
                      onChange={(c) => pick(keys, see, c)}
                      items={[{ value: 'none', label: 'None' }, ...(see.length && see.length < keys.length ? [{ value: 'see', label: 'Look only' }] : []), { value: 'all', label: 'All' }]}
                    />
                  )}
                </div>
                {secret && <p className="mb-3 text-xs text-muted">Leave one unticked and it shows as dots for this role, on every screen and in every file.</p>}
                <div className={secret ? 'grid gap-3 md:grid-cols-2' : 'space-y-4'}>
                  {secret
                    ? permissions.map(tick)
                    : LEVELS.map(({ level, title, icon }) => {
                        const some = permissions.filter((p) => p.level === level);
                        return some.length > 0 && (
                          <div key={level}>
                            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted [&>svg]:h-3.5 [&>svg]:w-3.5">{icon}{title}</p>
                            <div className="space-y-2.5">{some.map(tick)}</div>
                          </div>
                        );
                      })}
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
