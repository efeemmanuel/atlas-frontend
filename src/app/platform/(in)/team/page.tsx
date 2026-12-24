/** The people who run Atlas. */
'use client';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { usePlatform } from '@/components/platform/session';
import { Member, MemberState, NewSignIn, RoleTicks, TemporaryPassword } from '@/components/platform/team';
import { useGet } from '@/components/platform/types';
import { Avatar, Button, DataTable, EmptyState, FormDialog, Input, Notice, PageHeader, Panel, SearchBox, Toolbar } from '@/components/ui';
import { api } from '@/lib/api';
import { ago } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';

export default function TeamPage() {
  const { admin, can } = usePlatform();
  const [q, setQ] = useState('');
  const list = useGet<Member[]>(`/platform/team${q ? `?q=${encodeURIComponent(q)}` : ''}`);
  const [adding, setAdding] = useState(false);
  const [made, setMade] = useState<NewSignIn | null>(null);
  return (
    <div>
      <PageHeader title="Team" subtitle="The people who run Atlas" actions={can('team.manage') && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add person</Button>} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={q} onChange={setQ} placeholder="Search name or email" />} />
        <DataTable
          rows={list.data}
          loading={list.loading}
          rowKey={(m) => m.id}
          rowHref={(m) => `/platform/team/${m.id}`}
          columns={[
            { key: 'who', header: 'Person', cell: (m) => <span className="flex items-center gap-3"><Avatar name={m.fullName} /><span><span className="font-medium">{m.fullName}{m.id === admin.id && ' (you)'}</span><span className="block text-xs text-muted">{m.email}</span></span></span> },
            { key: 'roles', header: 'Roles', cell: (m) => m.roles.map((r) => r.name).join(', ') || 'None' },
            { key: 'last', header: 'Last signed in', className: 'whitespace-nowrap', cell: (m) => (m.lastLoginAt ? ago(m.lastLoginAt) : 'Never') },
            { key: 'state', header: 'Status', cell: (m) => <MemberState m={m} /> },
          ]}
          empty={<EmptyState title="Nobody matches">Try another search.</EmptyState>}
        />
      </Panel>
      {adding && <AddPerson onClose={() => setAdding(false)} onDone={(s) => { setAdding(false); setMade(s); list.reload(); }} />}
      {made && <TemporaryPassword signIn={made} onDone={() => setMade(null)} />}
    </div>
  );
}

function AddPerson({ onClose, onDone }: { onClose: () => void; onDone: (s: NewSignIn) => void }) {
  const { f, set, bind } = useForm({ fullName: '', email: '', roleIds: [] as string[] });
  const { busy, error, run } = useSave();
  const save = () => run(async () => onDone(await api('/platform/team', { method: 'POST', body: f })));
  return (
    <FormDialog title="Add someone to the team" onClose={onClose} onSubmit={save} submitLabel="Add person" busy={busy} error={error}>
      <Input label="Full name" required minLength={2} maxLength={150} {...bind('fullName')} />
      <Input label="Email" type="email" required maxLength={254} {...bind('email')} />
      <RoleTicks value={f.roleIds} onChange={(roleIds) => set({ roleIds })} />
    </FormDialog>
  );
}
