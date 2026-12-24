/** Orders read from customers' messages, waiting for someone to check them. */
'use client';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CaptureBadge } from '@/components/captures/parts';
import { CaptureStatus, OrderCapture, STATUS_LABELS } from '@/components/captures/types';
import { Model } from '@/components/three/lazy';
import { Button, DataTable, EmptyState, Notice, PageHeader, Pager, Panel, Tabs } from '@/components/ui';
import { when } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';

export default function AiOrdersPage() {
  const s = useSession();
  const router = useRouter();
  const [status, setStatus] = useState<CaptureStatus | ''>('review');
  const list = useList<OrderCapture>('/order-captures', { status });
  return (
    <div>
      <PageHeader title="AI orders" subtitle="Turn a customer's message into an order. You check it before it is saved." actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => router.push('/ai-orders/new')}>Read a message</Button>} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <div className="border-b border-line px-4 pt-2"><Tabs value={status} onChange={setStatus} items={[...(Object.entries(STATUS_LABELS) as [CaptureStatus, string][]).map(([value, label]) => ({ value, label })), { value: '' as const, label: 'All' }]} /></div>
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(c) => c.id}
          rowHref={(c) => `/ai-orders/${c.id}`}
          columns={[
            { key: 'message', header: 'Message', cell: (c) => <><span className="font-medium">{c.draft?.customer.text ?? 'No customer named'}</span><span className="line-clamp-1 max-w-md text-xs text-muted">{c.sourceText ?? 'From a screenshot'}</span></> },
            { key: 'lines', header: 'Products', align: 'right', cell: (c) => c.draft?.lines.length ?? '—' },
            { key: 'check', header: 'To look at', align: 'right', cell: (c) => (c.status === 'review' ? (c.draft?.needsAttention ?? '—') : '—') },
            { key: 'read', header: 'Read', className: 'whitespace-nowrap', cell: (c) => when(c.createdAt, s.branding.timezone) },
            { key: 'status', header: 'Status', cell: (c) => <CaptureBadge status={c.status} /> },
          ]}
          empty={<EmptyState art={<Model kind="parcel" show3d={s.branding.show3d} motion={s.motion} size={120} />} title={status === 'review' ? 'Nothing to check' : 'Nothing here'}>{status === 'review' ? 'Paste a message or upload a screenshot to start an order from it.' : 'Try another tab.'}</EmptyState>}
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
    </div>
  );
}
