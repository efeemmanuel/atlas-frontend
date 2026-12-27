/** Who is in a business and who is invited, and help with signing in. Nobody here can see or set a password. */
'use client';
import { KeyRound, LockOpen, MailPlus, MoreVertical, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { Avatar, Badge, Button, Confirm, DataTable, EmptyState, FormDialog, Input, Menu, MenuItem, Notice, Pager, Panel, SearchBox, Toolbar, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, when } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';
import { Invited, InviteLink } from './invite-result';
import { usePlatform } from './session';
import { TenantDetail, useGet } from './types';

interface Person { id: string; fullName: string; email: string; status: string; isOwner: boolean; lastLoginAt: string | null; locked: boolean; app: boolean; roles: string }
interface Invitation { id: string; fullName: string; email: string; expiresAt: string; expired: boolean }

export function TenantPeople({ tenant: t, onChanged }: { tenant: TenantDetail; onChanged: () => void }) {
  const toast = useToast();
  const helps = usePlatform().can('businesses.people');
  const base = `/platform/tenants/${t.id}`;
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const list = useGet<{ data: Person[]; total: number; invitations: Invitation[] }>(`${base}/people?page=${page}&limit=20${q ? `&q=${encodeURIComponent(q)}` : ''}`);
  const [inviting, setInviting] = useState(false);
  const [invited, setInvited] = useState<Invited | null>(null);
  const [cancelling, setCancelling] = useState<Invitation | null>(null);
  const [lost, setLost] = useState<Person | null>(null);
  const { busy, error, setError, run } = useSave();

  const reset = (p: Person) =>
    api(`${base}/people/${p.id}/reset-password`, { method: 'POST' }).then((r) => toast(r.emailSent ? `A link to choose a new password went to ${p.email}.` : "The email didn't go out. Email isn't set up for Atlas yet.", r.emailSent ? 'ok' : 'bad'), (e) => toast(e.message, 'bad'));
  const unlock = (p: Person) => api(`${base}/people/${p.id}/unlock`, { method: 'POST' }).then((r) => { toast(r.message); list.reload(); }, (e) => toast(e.message, 'bad'));
  const appOff = (p: Person) => run(async () => { const r = await api(`${base}/people/${p.id}/app-off`, { method: 'POST' }); toast(r.message); setLost(null); list.reload(); });
  const sent = (r: Invited) => {
    if (r.emailSent) toast(`Invitation sent to ${r.email}.`);
    else setInvited(r);
    list.reload();
  };
  const resend = (i: Invitation) => run(async () => sent(await api(`${base}/invitations/${i.id}/resend`, { method: 'POST' })));
  const cancel = (i: Invitation) =>
    run(async () => {
      await api(`${base}/invitations/${i.id}`, { method: 'DELETE' });
      toast(`Invitation for ${i.fullName} cancelled.`);
      setCancelling(null);
      list.reload();
    });
  const waiting = list.data?.invitations ?? [];

  return (
    <div className="space-y-4">
      {(list.error || (error && !cancelling && !lost)) && <Notice>{list.error || error}</Notice>}
      {!!waiting.length && (
        <Panel pad={false} title="Invited, not joined yet">
          <DataTable
            rows={waiting}
            rowKey={(i) => i.id}
            columns={[
              { key: 'who', header: 'Invited', cell: (i) => <><span className="font-medium">{i.fullName}</span><span className="block text-xs text-muted">{i.email}</span></> },
              { key: 'expires', header: 'Link', cell: (i) => (i.expired ? <Badge status="expired" /> : `Works until ${when(i.expiresAt)}`) },
              { key: 'do', header: '', align: 'right', cell: (i) => helps && (
                <span className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" disabled={busy} aria-label={`Resend to ${i.fullName}`} onClick={() => resend(i)}>Resend</Button>
                  <Button size="sm" variant="ghost" disabled={busy} aria-label={`Cancel invitation for ${i.fullName}`} onClick={() => { setError(''); setCancelling(i); }}>Cancel</Button>
                </span>
              ) },
            ]}
          />
        </Panel>
      )}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search name or email" />}>
          {helps && <Button variant="secondary" icon={<MailPlus className="h-4 w-4" />} onClick={() => setInviting(true)}>Invite an admin</Button>}
        </Toolbar>
        <DataTable
          rows={list.data?.data}
          loading={list.loading}
          rowKey={(p) => p.id}
          columns={[
            { key: 'who', header: 'Person', cell: (p) => <span className="flex items-center gap-3"><Avatar name={p.fullName} /><span><span className="font-medium">{p.fullName}</span><span className="block text-xs text-muted">{p.email}</span></span></span> },
            { key: 'roles', header: 'Role', cell: (p) => p.roles || (p.isOwner ? 'Owner' : 'None') },
            { key: 'last', header: 'Last signed in', className: 'whitespace-nowrap', cell: (p) => (p.lastLoginAt ? ago(p.lastLoginAt) : 'Never') },
            { key: 'status', header: 'Status', cell: (p) => (p.locked ? <Badge tone="bad">Locked</Badge> : <Badge status={p.status} />) },
            { key: 'do', header: '', align: 'right', cell: (p) => helps && (p.status === 'active' || p.locked) && (
              <Menu trigger={() => <Button size="icon" variant="ghost" aria-label={`Help ${p.fullName} sign in`} icon={<MoreVertical className="h-4 w-4" />} />}>
                {p.status === 'active' && <MenuItem icon={<KeyRound />} onClick={() => reset(p)}>Email a new-password link</MenuItem>}
                {p.locked && <MenuItem icon={<LockOpen />} onClick={() => unlock(p)}>Unlock now</MenuItem>}
                {p.app && <MenuItem icon={<Smartphone />} onClick={() => { setError(''); setLost(p); }}>Take their authenticator app off</MenuItem>}
              </Menu>
            ) },
          ]}
          empty={<EmptyState title={q ? 'Nobody matches' : 'Nobody has joined yet'}>{q ? 'Try another search.' : 'The first admin becomes the owner when they accept their invitation.'}</EmptyState>}
        />
        <Pager page={page} limit={20} total={list.data?.total ?? 0} onChange={setPage} />
      </Panel>
      {inviting && <InviteAdmin base={base} name={t.name} onClose={() => setInviting(false)} onDone={(r) => { setInviting(false); sent(r); onChanged(); }} />}
      {invited && <InviteLink invited={invited} onDone={() => setInvited(null)} />}
      <Confirm open={!!lost} onClose={() => setLost(null)} onConfirm={() => appOff(lost!)} title={`Take the authenticator app off for ${lost?.fullName}?`} confirmLabel="Take it off" busy={busy}>
        <p>For somebody who lost their phone. Their code comes by email again, and they get a message about it.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
      <Confirm open={!!cancelling} onClose={() => setCancelling(null)} onConfirm={() => cancel(cancelling!)} title={`Cancel the invitation for ${cancelling?.fullName}?`} confirmLabel="Cancel invitation" danger busy={busy}>
        <p>Their link stops working. You can invite them again later.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </div>
  );
}

function InviteAdmin({ base, name, onClose, onDone }: { base: string; name: string; onClose: () => void; onDone: (r: Invited) => void }) {
  const { f, bind } = useForm({ fullName: '', email: '', phone: '' });
  const { busy, error, run } = useSave();
  const save = () => run(async () => onDone(await api(`${base}/admins`, { method: 'POST', body: { fullName: f.fullName, email: f.email, ...(f.phone.trim() && { phone: f.phone }) } })));
  return (
    <FormDialog title={`Invite an admin to ${name}`} onClose={onClose} onSubmit={save} submitLabel="Send invitation" busy={busy} error={error}>
      <Input label="Full name" required minLength={2} maxLength={150} {...bind('fullName')} />
      <Input label="Email" type="email" required maxLength={254} {...bind('email')} />
      <Input label="Phone (optional)" type="tel" maxLength={25} {...bind('phone')} />
    </FormDialog>
  );
}
