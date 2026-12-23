/** Invitations sent, with resend and cancel. */
'use client';
import { useState } from 'react';
import { Badge, Button, Confirm, DataTable, EmptyState, Notice, Pager, Select, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { when, words } from '@/lib/format';
import { useList, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { EmailNotSent } from './email-not-sent';
import { Invitation } from './types';

const label = (status: string) => (status === 'revoked' ? 'Cancelled' : words(status));

export function Invitations() {
  const s = useSession();
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [cancelling, setCancelling] = useState<Invitation | null>(null);
  const [unsent, setUnsent] = useState<Invitation | null>(null);
  const { busy, error, setError, run } = useSave();
  const list = useList<Invitation>('/invitations', { status });
  const act = (i: Invitation, action: 'resend' | 'revoke') =>
    run(async () => {
      const { emailSent } = await api(`/invitations/${i.id}/${action}`, { method: 'POST' });
      if (action === 'revoke') toast(`Invitation for ${i.fullName} cancelled.`);
      else if (emailSent) toast(`New link sent to ${i.email}. The old one no longer works.`);
      else setUnsent(i);
      setCancelling(null);
      list.reload();
    });

  return (
    <>
      <div className="border-b border-line p-4">
        <div className="w-44">
          <Select aria-label="Invitation status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Any status</option>
            {['pending', 'expired', 'accepted', 'revoked'].map((k) => <option key={k} value={k}>{label(k)}</option>)}
          </Select>
        </div>
      </div>
      {(list.error || (error && !cancelling)) && <div className="p-4"><Notice>{list.error || error}</Notice></div>}
      <DataTable
        rows={list.rows}
        loading={list.loading}
        rowKey={(i) => i.id}
        columns={[
          { key: 'who', header: 'Invited', cell: (i) => <><span className="font-medium">{i.fullName}</span><span className="block text-xs text-muted">{i.email}</span></> },
          { key: 'role', header: 'Role', cell: (i) => <>{i.access.roles?.join(', ') || 'None'}{!!i.access.branches?.length && <span className="block text-xs text-muted">{i.access.branches.join(', ')}</span>}</> },
          { key: 'expires', header: 'Link expires', className: 'whitespace-nowrap', cell: (i) => (i.status === 'pending' || i.status === 'expired' ? when(i.expiresAt, s.branding.timezone) : '—') },
          { key: 'status', header: 'Status', cell: (i) => <Badge status={i.status}>{label(i.status)}</Badge> },
          ...(s.can('employees.invite')
            ? [{
                key: 'do', header: '', align: 'right' as const, cell: (i: Invitation) => (i.status === 'pending' || i.status === 'expired') && (
                  <span className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" disabled={busy} aria-label={`Resend to ${i.fullName}`} onClick={() => act(i, 'resend')}>Resend</Button>
                    <Button size="sm" variant="ghost" disabled={busy} aria-label={`Cancel invitation for ${i.fullName}`} onClick={() => { setError(''); setCancelling(i); }}>Cancel</Button>
                  </span>
                ),
              }]
            : []),
        ]}
        empty={<EmptyState title={status ? 'No invitations match' : 'No invitations yet'}>{status ? 'Try another status.' : 'People you invite by email show here until they join.'}</EmptyState>}
      />
      <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      <Confirm open={!!cancelling} onClose={() => setCancelling(null)} onConfirm={() => act(cancelling!, 'revoke')} title={`Cancel the invitation for ${cancelling?.fullName}?`} confirmLabel="Cancel invitation" danger busy={busy}>
        <p>Their link stops working. You can invite them again later.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
      {unsent && <EmailNotSent name={unsent.fullName} onDone={() => setUnsent(null)} />}
    </>
  );
}
