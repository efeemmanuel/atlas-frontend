/** One person who runs Atlas: their roles, their sign-in, and what they did. */
'use client';
import { KeyRound, MoreVertical, Pencil, UserCheck, UserX } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { ActivityList } from '@/components/platform/activity-list';
import { usePlatform } from '@/components/platform/session';
import { Member, MemberState, NewSignIn, RoleTicks, TemporaryPassword } from '@/components/platform/team';
import { useGet } from '@/components/platform/types';
import { Button, Confirm, Fact, Facts, FormDialog, Input, Menu, MenuItem, Notice, Panel, RecordPage, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, when } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';

type Asking = 'reset' | 'turn-off' | 'turn-on';

export default function MemberPage() {
  const { id } = useParams<{ id: string }>();
  const { admin, can } = usePlatform();
  const toast = useToast();
  const { data: m, error, loading, set } = useGet<Member>(`/platform/team/${id}`);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState<Asking | null>(null);
  const [made, setMade] = useState<NewSignIn | null>(null);
  const save = useSave();
  const me = id === admin.id;
  const ask = (a: Asking) => {
    save.setError('');
    setAsking(a);
  };
  const go = () =>
    save.run(async () => {
      const r = await api(`/platform/team/${id}/${asking}`, { method: 'POST' });
      if (asking === 'reset') setMade(r);
      else {
        set(r);
        toast(asking === 'turn-off' ? `${m!.fullName} can't sign in any more.` : `${m!.fullName} can sign in again.`);
      }
      setAsking(null);
    });
  const Q: Record<Asking, { title: string; text: string; yes: string }> = {
    reset: { title: `Reset the sign-in of ${m?.fullName}?`, text: 'For a lost password or phone. They are signed out, get a temporary password from you, and set up their authenticator app again.', yes: 'Reset sign-in' },
    'turn-off': { title: `Turn off ${m?.fullName}'s account?`, text: 'They are signed out at once and can’t sign in. What they did stays on record, and you can turn it back on.', yes: 'Turn off' },
    'turn-on': { title: `Turn ${m?.fullName}'s account back on?`, text: 'They can sign in again with the password and phone they had.', yes: 'Turn on' },
  };

  return (
    <>
      <RecordPage
        back={{ href: '/platform/team', label: 'Team' }}
        title={m?.fullName ?? 'Person'}
        badge={m && <MemberState m={m} />}
        subtitle={m && `${me ? 'This is you. ' : ''}On the team since ${when(m.createdAt)}`}
        error={error}
        loading={loading}
        actions={m && can('team.manage') && (
          <>
            {!me && (
              <Menu trigger={() => <Button variant="ghost" size="icon" aria-label={`More for ${m.fullName}`} icon={<MoreVertical className="h-4 w-4" />} />}>
                <MenuItem icon={<KeyRound />} onClick={() => ask('reset')}>Reset sign-in</MenuItem>
                {m.active ? <MenuItem icon={<UserX />} danger onClick={() => ask('turn-off')}>Turn off account</MenuItem> : <MenuItem icon={<UserCheck />} onClick={() => ask('turn-on')}>Turn account back on</MenuItem>}
              </Menu>
            )}
            <Button icon={<Pencil className="h-4 w-4" />} onClick={() => setEditing(true)}>{me ? 'Change name' : 'Name and roles'}</Button>
          </>
        )}
      >
        {m && (
          <>
            <Panel title="About">
              <Facts>
                <Fact label="Email"><TextLink href={`mailto:${m.email}`}>{m.email}</TextLink></Fact>
                <Fact label="Roles">
                  {m.roles.length ? <span className="flex flex-wrap gap-x-3 gap-y-1">{m.roles.map((r) => <TextLink key={r.id} href={`/platform/roles/${r.id}`}>{r.name}</TextLink>)}</span> : 'None, so no screens'}
                </Fact>
                <Fact label="Last signed in">{m.lastLoginAt ? ago(m.lastLoginAt) : 'Never'}</Fact>
              </Facts>
            </Panel>
            {can('activity.view') && <section><h2 className="mb-3 px-1 text-sm font-semibold text-fg">What {me ? 'you' : 'they'} did</h2><ActivityList adminId={id} /></section>}
          </>
        )}
      </RecordPage>
      {editing && m && <EditMember m={m} me={me} onClose={() => setEditing(false)} onDone={(next) => { set(next); setEditing(false); toast(`${next.fullName} saved.`); }} />}
      <Confirm open={!!asking} onClose={() => setAsking(null)} onConfirm={go} title={asking ? Q[asking].title : ''} confirmLabel={asking ? Q[asking].yes : ''} danger={asking === 'turn-off'} busy={save.busy}>
        <p>{asking && Q[asking].text}</p>
        {save.error && <div className="mt-3"><Notice>{save.error}</Notice></div>}
      </Confirm>
      {made && <TemporaryPassword signIn={made} onDone={() => setMade(null)} />}
    </>
  );
}

function EditMember({ m, me, onClose, onDone }: { m: Member; me: boolean; onClose: () => void; onDone: (m: Member) => void }) {
  const { f, set, bind } = useForm({ fullName: m.fullName, roleIds: m.roles.map((r) => r.id) });
  const { busy, error, run } = useSave();
  const save = () => run(async () => onDone(await api(`/platform/team/${m.id}`, { method: 'PATCH', body: me ? { fullName: f.fullName } : f })));
  return (
    <FormDialog title={me ? 'Change your name' : `${m.fullName}: name and roles`} onClose={onClose} onSubmit={save} submitLabel="Save" busy={busy} error={error}>
      <Input label="Full name" required minLength={2} maxLength={150} {...bind('fullName')} />
      {!me && <RoleTicks value={f.roleIds} onChange={(roleIds) => set({ roleIds })} />}
    </FormDialog>
  );
}
