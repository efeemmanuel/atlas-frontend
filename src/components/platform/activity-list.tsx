/** What platform admins did, newest first: everywhere, or for one business. */
'use client';
import { DataTable, EmptyState, Notice, Pager, TextLink } from '@/components/ui';
import { when, words } from '@/lib/format';
import { useList } from '@/lib/records';

interface Entry { id: string; at: string; action: string; entityType: string | null; details: Record<string, unknown> | null; tenantId: string | null; tenant: string | null; admin: string }

const DID: Record<string, string> = {
  'platform.login': 'Signed in',
  'platform.logout': 'Signed out',
  'platform.login_failed': 'Failed to sign in',
  'platform.locked': 'Locked after too many wrong tries',
  'platform.set_up': 'Set up their account',
  'platform.admin_created': 'Was made a platform admin',
  'platform.admin_reset': 'Had their sign-in reset',
  'platform.refresh_token_reused': 'Signed out for safety: an old session was used again',
  'platform.tenant_created': 'Brought in the business',
  'platform.setup_changed': 'Changed its packs, plan or features',
  'platform.tenant_suspended': 'Suspended it',
  'platform.tenant_reactivated': 'Reactivated it',
  'platform.entered': 'Went into the business',
  'platform.person_unlocked': 'Unlocked a person',
  'platform.pack_created': 'Made a sector pack',
  'platform.pack_changed': 'Changed a sector pack',
  'platform.pack_deleted': 'Deleted a sector pack',
  'platform.plan_created': 'Made a plan',
  'platform.plan_changed': 'Changed a plan',
  'platform.plan_deleted': 'Deleted a plan',
  'support.request_sent': 'Started a support conversation',
  'support.replied': 'Replied to a support request',
  'support.solved': 'Marked a support request as solved',
  'invitation.sent': 'Sent an invitation',
  'invitation.resent': 'Sent an invitation again',
  'invitation.revoked': 'Cancelled an invitation',
};
/** The one detail worth reading: a name, a number, an email or a reason. */
const about = (d: Entry['details']) => ['name', 'number', 'email', 'reason'].map((k) => d?.[k]).find((v) => typeof v === 'string') as string | undefined;

export function ActivityList({ tenantId }: { tenantId?: string }) {
  const list = useList<Entry>('/platform/activity', tenantId ? { tenantId } : {}, 25);
  return (
    <section className="panel">
      {list.error && <div className="p-4"><Notice>{list.error}</Notice></div>}
      <DataTable
        rows={list.rows}
        loading={list.loading}
        rowKey={(e) => e.id}
        columns={[
          { key: 'did', header: 'What', cell: (e) => <><span className="font-medium">{DID[e.action] ?? words(e.action)}</span>{about(e.details) && <span className="block text-xs text-muted">{about(e.details)}</span>}</> },
          ...(tenantId ? [] : [{ key: 'tenant', header: 'Business', cell: (e: Entry) => (e.tenantId && e.tenant ? <TextLink href={`/platform/tenants/${e.tenantId}`}>{e.tenant}</TextLink> : '—') }]),
          { key: 'who', header: 'Who', cell: (e) => e.admin },
          { key: 'at', header: 'When', className: 'whitespace-nowrap', cell: (e) => when(e.at) },
        ]}
        empty={<EmptyState title="Nothing yet">What platform admins do shows here.</EmptyState>}
      />
      <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
    </section>
  );
}
