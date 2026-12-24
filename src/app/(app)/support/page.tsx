/** Support: ask the people who run Atlas for help, and follow the answers. */
'use client';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Kind, KINDS, STATUS, SupportFull, SupportRow } from '@/components/support/types';
import { Model } from '@/components/three/lazy';
import { Badge, Button, Checkbox, DataTable, EmptyState, FormDialog, Input, Notice, PageHeader, Pager, Panel, QuickFilters, SearchBox, Select, Textarea, Toolbar, useToast, useUrlFilters } from '@/components/ui';
import { api } from '@/lib/api';
import { ago } from '@/lib/format';
import { useList, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

export default function SupportPage() {
  const s = useSession();
  const F = useUrlFilters({ q: '', status: '' });
  const [asking, setAsking] = useState(false);
  const list = useList<SupportRow>('/support', { q: F.values.q, status: F.values.status });
  const everyone = s.can('support.all');
  const ask = <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAsking(true)}>Contact Atlas</Button>;
  return (
    <div>
      <PageHeader title="Support" subtitle={everyone ? 'What your business has asked Atlas' : 'Your requests to Atlas'} actions={ask} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <Toolbar search={<SearchBox value={F.values.q} onChange={(q) => F.set({ q })} placeholder="Search subject or number" />} />
        <QuickFilters value={F.values.status} onChange={(status) => F.set({ status })} items={[{ value: '', label: 'All' }, ...Object.entries(STATUS.business).map(([value, x]) => ({ value, label: x.label }))]} />
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(r) => r.id}
          rowHref={(r) => `/support/${r.id}`}
          columns={[
            { key: 'subject', header: 'Request', cell: (r) => <><span className={r.unread ? 'font-semibold' : 'font-medium'}>{r.subject}</span>{r.unread && <span className="ml-2 align-middle"><Badge tone="brand">New reply</Badge></span>}<span className="block text-xs text-muted">{r.number}. {KINDS[r.kind]}</span></> },
            ...(everyone ? [{ key: 'who', header: 'Started by', cell: (r: SupportRow) => (r.startedBy === 'atlas' ? 'Atlas' : (r.createdByName ?? '—')) }] : []),
            { key: 'last', header: 'Last message', className: 'whitespace-nowrap', cell: (r) => ago(r.lastMessageAt) },
            { key: 'status', header: 'Status', cell: (r) => <Badge tone={STATUS.business[r.status].tone}>{STATUS.business[r.status].label}</Badge> },
          ]}
          empty={F.values.q || F.values.status
            ? <EmptyState title="No requests match">Try another search or filter.</EmptyState>
            : <EmptyState art={<Model kind="parcel" show3d={s.branding.show3d} motion={s.motion} size={120} />} title="No requests yet">Stuck, or missing something? Write to us and the reply shows here and by email.</EmptyState>}
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
      {asking && <AskDialog onClose={() => setAsking(false)} />}
    </div>
  );
}

function AskDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [f, setF] = useState({ kind: 'problem' as Kind, subject: '', message: '', urgent: false });
  const send = () =>
    run(async () => {
      const r = await api<SupportFull>('/support', { method: 'POST', body: f });
      toast(`Sent to Atlas as ${r.number}.`);
      onClose();
      router.push(`/support/${r.id}`);
    });
  return (
    <FormDialog title="Contact Atlas" submitLabel="Send" onClose={onClose} onSubmit={send} busy={busy} error={error}>
      <Select label="What is it about?" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Kind })}>
        {Object.entries(KINDS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
      </Select>
      <Input label="Subject" required minLength={3} maxLength={150} placeholder="Shipment page is empty" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} />
      <Textarea label="Message" required rows={5} maxLength={5000} help="Say what you did and what happened. Never send a password." value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
      <Checkbox label="Urgent" help="Work has stopped because of this" checked={f.urgent} onChange={(e) => setF({ ...f, urgent: e.target.checked })} />
    </FormDialog>
  );
}
