/** Notifications: what needs attention, newest first. Most close by themselves once the problem is gone. */
'use client';
import { RefreshCw, SlidersHorizontal } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { AlertDrawer } from '@/components/notifications/alert-drawer';
import { RulesForm } from '@/components/notifications/rules-form';
import { Alert, alertsChanged, RULES, statusLabel } from '@/components/notifications/types';
import { Model } from '@/components/three/lazy';
import { Badge, Button, DataTable, EmptyState, Notice, PageHeader, Pager, Panel, Select, Tabs, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, words } from '@/lib/format';
import { useList, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

export default function AlertsPage() {
  const s = useSession();
  const router = useRouter();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [status, setStatus] = useState('');
  const params = useSearchParams();
  const [rule, setRule] = useState(() => params.get('rule') ?? '');
  const asked = params.get('open');
  const [openId, setOpenId] = useState<string | null>(asked);
  // The bell opens one while this page is already showing.
  const [lastAsked, setLastAsked] = useState(asked);
  if (asked !== lastAsked) {
    setLastAsked(asked);
    if (asked) setOpenId(asked);
  }
  const [rules, setRules] = useState(false);
  const list = useList<Alert>('/alerts', { status, rule });
  const check = () =>
    run(async () => {
      const { open } = await api('/alerts/run-checks', { method: 'POST' });
      list.reload();
      alertsChanged();
      toast(open ? `Checked. ${open} open.` : 'Checked. Nothing needs attention.');
    });

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle="What needs attention"
        actions={
          <>
            <Button variant="secondary" icon={<SlidersHorizontal className="h-4 w-4" />} onClick={() => setRules(true)}>Rules</Button>
            {s.can('alerts.configure') && <Button variant="secondary" busy={busy} icon={<RefreshCw className="h-4 w-4" />} onClick={check}>Check now</Button>}
          </>
        }
      />
      {(list.error || error) && <div className="mb-4"><Notice>{list.error || error}</Notice></div>}
      <Panel pad={false}>
        <div className="px-4 pt-2"><Tabs value={status} onChange={setStatus} items={[{ value: '', label: 'Current' }, { value: 'open', label: 'New' }, { value: 'acknowledged', label: 'Being dealt with' }, { value: 'closed', label: 'Closed' }]} /></div>
        <div className="border-b border-line p-4">
          <div className="w-64">
            <Select aria-label="Kind of notification" value={rule} onChange={(e) => setRule(e.target.value)}>
              <option value="">Every kind</option>
              {Object.entries(RULES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </Select>
          </div>
        </div>
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(a) => a.id}
          onRowClick={(a) => setOpenId(a.id)}
          columns={[
            { key: 'alert', header: 'Notification', cell: (a) => <><span className="font-medium">{a.title}</span><span className="block text-xs text-muted">{a.message}</span></> },
            ...(s.branches.length > 1 ? [{ key: 'branch', header: 'Branch', cell: (a: Alert) => s.branches.find((b) => b.id === a.branchId)?.name ?? '—' }] : []),
            { key: 'severity', header: 'Level', cell: (a) => <Badge status={a.severity}>{words(a.severity)}</Badge> },
            { key: 'opened', header: 'Opened', className: 'whitespace-nowrap', cell: (a) => ago(a.openedAt) },
            { key: 'status', header: 'Status', cell: (a) => <Badge status={a.status}>{statusLabel(a)}</Badge> },
          ]}
          empty={
            status || rule ? (
              <EmptyState title="No notifications match">Try other filters.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="parcel" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="All clear">Nothing needs attention right now.</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
      {openId && <AlertDrawer key={openId} id={openId} onClose={() => { setOpenId(null); if (asked) router.replace('/notifications'); }} onChanged={list.reload} />}
      {rules && <RulesForm onClose={() => setRules(false)} />}
    </div>
  );
}
