/** Invoices, waybills and receipts read from a photo or PDF, waiting for someone to check them. */
'use client';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useDocumentKinds } from '@/components/captures/access';
import { CaptureBadge } from '@/components/captures/parts';
import { CaptureStatus, DocumentCapture, DOCUMENTS, STATUS_LABELS } from '@/components/captures/types';
import { Model } from '@/components/three/lazy';
import { Button, DataTable, EmptyState, Notice, PageHeader, Pager, Panel, Select, Tabs } from '@/components/ui';
import { when } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';

export default function AiPaperworkPage() {
  const s = useSession();
  const router = useRouter();
  const [status, setStatus] = useState<CaptureStatus | ''>('review');
  const [kind, setKind] = useState('');
  const list = useList<DocumentCapture>('/document-captures', { status, kind });
  const canAdd = useDocumentKinds().length > 0;
  return (
    <div>
      <PageHeader title="AI paperwork" subtitle="Turn a photo or PDF into a record. You check it before it is saved." actions={canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/ai-paperwork/new')}>Read a document</Button>} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <div className="px-4 pt-2"><Tabs value={status} onChange={setStatus} items={[...(Object.entries(STATUS_LABELS) as [CaptureStatus, string][]).map(([value, label]) => ({ value, label })), { value: '' as const, label: 'All' }]} /></div>
        <div className="border-b border-line p-4">
          <div className="w-64">
            <Select aria-label="Kind of document" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">Every kind</option>
              {Object.entries(DOCUMENTS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </Select>
          </div>
        </div>
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(c) => c.id}
          rowHref={(c) => `/ai-paperwork/${c.id}`}
          columns={[
            { key: 'file', header: 'Document', cell: (c) => <><span className="break-all font-medium">{c.fileName}</span><span className="block text-xs text-muted">{DOCUMENTS[c.kind]}</span></> },
            { key: 'check', header: 'To look at', align: 'right', cell: (c) => (c.status === 'review' ? (c.draft?.needsAttention ?? '—') : '—') },
            { key: 'read', header: 'Read', className: 'whitespace-nowrap', cell: (c) => when(c.createdAt, s.branding.timezone) },
            { key: 'status', header: 'Status', cell: (c) => <CaptureBadge status={c.status} /> },
          ]}
          empty={<EmptyState art={<Model kind="parcel" show3d={s.branding.show3d} motion={s.motion} size={120} />} title={status === 'review' && !kind ? 'Nothing to check' : 'Nothing here'}>{status === 'review' && !kind ? 'Upload an invoice, a waybill or an expense receipt to start.' : 'Try another tab or kind.'}</EmptyState>}
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
    </div>
  );
}
