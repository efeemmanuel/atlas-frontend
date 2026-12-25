/** Businesses that ask for another sector pack or kind of business, waiting for a yes or no. Shows nothing while nobody asks. */
'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Button, FormDialog, Input, Notice, Panel, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { ago } from '@/lib/format';
import { number, useSave } from '@/lib/records';
import { usePlatform } from './session';
import { PackRequest, priceOf, useGet, wanted } from './types';

export function PackRequests({ tenantId, onDone }: { /** Only of this business. */ tenantId?: string; onDone: () => void }) {
  const { can } = usePlatform();
  const { data, error, reload } = useGet<{ data: PackRequest[] }>(`/platform/pack-requests${tenantId ? `?tenantId=${tenantId}` : ''}`);
  const [answering, setAnswering] = useState<{ request: PackRequest; yes: boolean } | null>(null);
  if (error) return <div className="mb-4"><Notice>{error}</Notice></div>;
  if (!data?.data.length) return null;
  return (
    <div className="mb-5">
      <Panel title="Asked for more" pad={false}>
        <ul className="divide-y divide-line border-t border-line text-sm">
          {data.data.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1 basis-60">
                <p className="font-medium text-fg">{!tenantId && <><Link href={`/platform/tenants/${r.tenantId}`} className="hover:underline">{r.tenant}</Link>: </>}{wanted(r)}</p>
                {r.note && <p className="text-fg">“{r.note}”</p>}
                <p className="text-xs text-muted">{[r.askedByName, ago(r.createdAt), r.listed !== null && priceOf({ price: r.listed, currency: r.currency, period: r.period })].filter(Boolean).join(' · ')}</p>
              </div>
              {can('businesses.setup') && <><Button size="sm" variant="ghost" onClick={() => setAnswering({ request: r, yes: false })}>Say no</Button><Button size="sm" onClick={() => setAnswering({ request: r, yes: true })}>Approve</Button></>}
            </li>
          ))}
        </ul>
      </Panel>
      {answering && <Answer key={answering.request.id} {...answering} onClose={() => setAnswering(null)} onDone={() => { setAnswering(null); reload(); onDone(); }} />}
    </div>
  );
}

function Answer({ request: r, yes, onClose, onDone }: { request: PackRequest; yes: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [price, setPrice] = useState(`${r.listed ?? ''}`);
  const [reason, setReason] = useState('');
  const send = () => run(async () => {
    await api(`/platform/pack-requests/${r.id}/${yes ? 'approve' : 'refuse'}`, { method: 'POST', body: yes ? { price: r.currency ? (number(price) ?? undefined) : undefined } : { reason: reason.trim() } });
    toast(yes ? `${r.tenant} has ${wanted(r)} now.` : `${r.tenant} is told.`);
    onDone();
  });
  return (
    <FormDialog title={yes ? `Give ${r.tenant} ${wanted(r)}?` : `Say no to ${r.tenant}?`} submitLabel={yes ? 'Approve' : 'Send answer'} onClose={onClose} onSubmit={send} busy={busy} error={error}>
      {yes ? (
        <>
          <p className="text-sm text-muted">They get {wanted(r)} beside what they have, straight away. Nothing they have changes.</p>
          {r.currency ? <Input label={`Price, every ${r.period === 'yearly' ? 'year' : 'month'} (${r.currency})`} type="number" inputMode="decimal" min={0} step="0.01" required value={price} onChange={(e) => setPrice(e.target.value)} help="On top of their plan. It goes on their next invoice by itself." />
            : <Notice tone="info">This business has no plan, so nothing is charged for it.</Notice>}
        </>
      ) : <Textarea label="Why?" required minLength={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} help="They read this as you write it." />}
    </FormDialog>
  );
}
