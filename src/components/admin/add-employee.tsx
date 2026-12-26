/** Add someone: by an invitation email, or right away with a temporary password to pass on. */
'use client';
import { Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Dialog, FormDrawer, Input, ListSelect, Notice, Segmented, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { BranchChoice } from './branch-choice';
import { EmailNotSent } from './email-not-sent';
import { Employee, Role } from './types';

export function AddEmployee({ onClose, onInvited, onCreated }: { onClose: () => void; onInvited: () => void; onCreated: (id: string) => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [roles, setRoles] = useState<Role[]>([]);
  const [rolesError, setRolesError] = useState('');
  const [unsent, setUnsent] = useState(false);
  const [made, setMade] = useState<{ employee: Employee; temporaryPassword: string }>();
  const { f, set, bind, dirty } = useForm({ how: 'invite' as 'invite' | 'password', fullName: '', email: '', phone: '', role: '', branchIds: null as string[] | null });
  // Someone who may not hand out roles can still add people; an administrator gives the role later.
  const canGiveRoles = s.can('roles.manage') && s.can('employees.view');
  useEffect(() => {
    if (canGiveRoles) api('/roles').then(setRoles, (e) => setRolesError(e.message));
  }, [canGiveRoles]);

  const save = () =>
    run(async () => {
      if (f.role && f.branchIds?.length === 0) throw new Error('Choose at least one branch, or choose all branches.');
      const person = { fullName: f.fullName, email: f.email, ...(f.phone.trim() && { phone: f.phone }) };
      if (f.how === 'invite') {
        const role = roles.find((r) => r.id === f.role);
        // Invitations name roles and branches instead of using IDs.
        const branches = f.branchIds?.map((id) => s.branches.find((b) => b.id === id)!.code);
        const { emailSent } = await api('/employees/invite', { method: 'POST', body: { ...person, ...(role && { access: { roles: [role.name], ...(branches && { branches }) } }) } });
        if (emailSent) {
          toast(`Invitation sent to ${f.email}.`);
          onInvited();
        } else setUnsent(true);
        return;
      }
      const created = await api('/employees', { method: 'POST', body: person });
      setMade(created); // shown whatever happens next: this password can't be read again
      if (f.role) await api(`/employees/${created.employee.id}/roles`, { method: 'POST', body: { roleId: f.role, scopeType: f.branchIds ? 'branches' : 'tenant', ...(f.branchIds && { branchIds: f.branchIds }) } });
    });

  if (made) return <PasswordDialog {...made} roleError={error} onDone={() => onCreated(made.employee.id)} />;
  if (unsent) return <EmailNotSent name={f.fullName} onDone={onInvited} />;
  return (
    <FormDrawer title="Add employee" submitLabel={f.how === 'invite' ? 'Send invitation' : 'Add employee'} onClose={onClose} onSubmit={save} busy={busy} error={error || rolesError} dirty={dirty}>
      <Segmented label="How they join" value={f.how} onChange={(how) => set({ how })} items={[{ value: 'invite', label: 'Invite by email' }, { value: 'password', label: 'Temporary password' }]} />
      <p className="text-sm text-muted">{f.how === 'invite' ? 'Atlas emails them a link that works for 7 days. They choose their own password.' : 'You get a password to give them. They choose their own when they first sign in.'}</p>
      <Input label="Full name" required maxLength={150} {...bind('fullName')} />
      <Input label="Email" type="email" required maxLength={254} help="They sign in with this. It can't be changed later." {...bind('email')} />
      <Input label="Phone" type="tel" maxLength={25} {...bind('phone')} />
      {canGiveRoles ? (
        <>
          <ListSelect label="Role" none="No role yet (they won't see anything)" help="What they can see and do" options={roles.map((r) => ({ id: r.id, label: r.name }))} value={f.role} onChange={(role) => set({ role })} />
          {f.role && <BranchChoice value={f.branchIds} onChange={(branchIds) => set({ branchIds })} />}
        </>
      ) : (
        <Notice tone="info">They won&apos;t see anything until someone who manages roles gives them one.</Notice>
      )}
    </FormDrawer>
  );
}

function PasswordDialog({ employee, temporaryPassword, roleError, onDone }: { employee: Employee; temporaryPassword: string; roleError: string; onDone: () => void }) {
  const [copied, setCopied] = useState('');
  const copy = () => navigator.clipboard.writeText(temporaryPassword).then(() => setCopied('Copied.'), () => setCopied('Select the password and copy it.'));
  return (
    <Dialog open onClose={onDone} title={`${employee.fullName} added`} footer={<Button variant="secondary" onClick={onDone}>Done</Button>}>
      {roleError && <Notice title="The role wasn't given">{roleError}</Notice>}
      <Notice tone="warn">Copy the password now: it isn&apos;t shown again. Give it only to {employee.fullName}.</Notice>
      <Input label="Signs in with" readOnly value={employee.email} />
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1"><Input label="Temporary password" readOnly value={temporaryPassword} onFocus={(e) => e.target.select()} /></div>
        <Button icon={<Copy className="h-4 w-4" />} onClick={copy}>Copy</Button>
      </div>
      <p role="status" className="text-xs text-muted">{copied}</p>
    </Dialog>
  );
}
