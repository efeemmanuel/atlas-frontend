/** Shared by the Team screens: what the API sends, choosing roles, and the temporary password shown once. */
'use client';
import { useState } from 'react';
import { Role } from '@/components/admin/types';
import { Badge, Button, Checkbox, Dialog, Input, Notice, Skeleton } from '@/components/ui';
import { usePlatform } from './session';
import { useGet } from './types';

export interface Member { id: string; fullName: string; email: string; active: boolean; waiting: boolean; locked: boolean; lastLoginAt: string | null; createdAt: string; roles: { id: string; name: string }[] }
export interface NewSignIn { fullName: string; email: string; password: string }

export function MemberState({ m }: { m: Member }) {
  if (!m.active) return <Badge tone="neutral">Turned off</Badge>;
  if (m.locked) return <Badge tone="bad">Locked</Badge>;
  return m.waiting ? <Badge tone="warn">Not signed in yet</Badge> : <Badge tone="ok">Active</Badge>;
}

/** Only roles that allow no more than you can be given. */
export function RoleTicks({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const { admin } = usePlatform();
  const { data, error } = useGet<Role[]>('/platform/roles');
  if (error) return <Notice>{error}</Notice>;
  if (!data) return <Skeleton className="h-32 w-full" />;
  const mayGive = (r: Role) => admin.isSuper || (!r.isSystem && r.permissions.every((k) => admin.can.includes(k)));
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-sm font-medium text-fg">Roles</legend>
      {data.map((r) => (
        <Checkbox key={r.id} label={r.name} help={mayGive(r) ? (r.description ?? undefined) : 'It allows more than you can do yourself.'} disabled={!mayGive(r)} checked={value.includes(r.id)} onChange={(e) => onChange(e.target.checked ? [...value, r.id] : value.filter((x) => x !== r.id))} />
      ))}
    </fieldset>
  );
}

export function TemporaryPassword({ signIn, onDone }: { signIn: NewSignIn; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(`Sign in: ${window.location.origin}/platform/login\nEmail: ${signIn.email}\nTemporary password: ${signIn.password}`).then(() => setCopied(true), () => null);
  return (
    <Dialog open onClose={onDone} title={`${signIn.fullName} can sign in`} footer={<><Button variant="secondary" onClick={onDone}>Done</Button><Button onClick={copy}>{copied ? 'Copied' : 'Copy sign-in details'}</Button></>}>
      <div className="space-y-4">
        <Notice tone="warn">Give this to {signIn.fullName} yourself. It isn&apos;t shown again. They choose their own password and set up an authenticator app the first time.</Notice>
        <Input label="Email" readOnly value={signIn.email} />
        <Input label="Temporary password" readOnly value={signIn.password} onFocus={(e) => e.target.select()} />
      </div>
    </Dialog>
  );
}
