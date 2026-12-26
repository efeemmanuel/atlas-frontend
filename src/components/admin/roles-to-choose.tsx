/** Some permissions were joined into one. A role that had only a part of one doesn't have it until somebody chooses here, once. */
'use client';
import { useCallback, useEffect, useState } from 'react';
import { Button, Checkbox, Notice, Panel, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { Role } from './types';

type Waiting = NonNullable<Role['waiting']>[number];

export function RolesToChoose() {
  const [roles, setRoles] = useState<Role[]>([]);
  const load = useCallback(() => {
    api<Role[]>('/roles').then((all) => setRoles(all.filter((r) => r.waiting?.length)), () => null); // the page itself says when the API can't be reached
  }, []);
  useEffect(load, [load]);
  if (!roles.length) return null;
  return (
    <div className="mb-6">
      <Panel title="Choose what these roles may do">
        <p className="mb-5 max-w-2xl text-sm text-muted">We joined some permissions, so there are fewer to tick. These roles had only a part of a joined one, so for now they don&apos;t have it. Tick what they should have.</p>
        <div className="divide-y divide-line">{roles.map((r) => <OneRole key={r.id} role={r} onDone={load} />)}</div>
      </Panel>
    </div>
  );
}

const what = (w: Waiting) => [w.had.length > 0 && `Had: ${w.had.join(', ')}.`, w.lacks.length > 0 && `New for them: ${w.lacks.join(', ')}.`].filter(Boolean).join(' ') || w.description;

function OneRole({ role, onDone }: { role: Role; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [give, setGive] = useState<string[]>([]);
  const save = () =>
    run(async () => {
      await api(`/roles/${role.id}/waiting`, { method: 'POST', body: { give } });
      toast(`${role.name} saved. It applies to everyone with this role.`);
      onDone();
    });
  return (
    <section aria-label={role.name} className="py-5 first:pt-0 last:pb-0">
      <h3 className="text-sm font-semibold text-fg"><TextLink href={`/roles/${role.id}`}>{role.name}</TextLink> <span className="font-normal text-muted">{role.userCount === 1 ? '1 person' : `${role.userCount} people`}</span></h3>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {role.waiting!.map((w) => <Checkbox key={w.key} label={w.name} help={what(w)} checked={give.includes(w.key)} onChange={(e) => setGive(e.target.checked ? [...give, w.key] : give.filter((k) => k !== w.key))} />)}
      </div>
      {error && <div className="mt-4"><Notice>{error}</Notice></div>}
      <Button size="sm" variant="secondary" className="mt-4" busy={busy} onClick={save}>{give.length ? 'Save' : 'Give none of these'}</Button>
    </section>
  );
}
