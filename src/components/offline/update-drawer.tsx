/** A quick look at one refused update: why, what was entered, where to do it again, and clearing it from the list. */
'use client';
import { useState } from 'react';
import { useCanAdjust, useCanWriteReceipts } from '@/components/stock/pickers';
import { Button, Confirm, Drawer, Fact, Facts, Notice, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { num, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { OfflineUpdate, SENT_BY, titleOf } from './types';

const RECORDS: Record<string, { href: string; module: string; permission: string }> = {
  shipment: { href: '/shipments', module: 'shipments', permission: 'shipments.view' },
  delivery_link: { href: '/shipments', module: 'shipments', permission: 'shipments.view' },
  transfer: { href: '/transfers', module: 'transfers', permission: 'transfers.view' },
  goods_receipt: { href: '/goods-receipts', module: 'stock_records', permission: 'inventory.view' },
};

export function UpdateDrawer({ update: u, onClose, onDone }: { update: OfflineUpdate; onClose: () => void; onDone: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const [asking, setAsking] = useState(false);
  const canReceive = useCanWriteReceipts() && s.moduleOn('stock_records');
  const canAdjust = useCanAdjust() && s.moduleOn('stock_records');
  const record = RECORDS[u.type.split('.')[0]];
  const again =
    u.record && record && s.moduleOn(record.module) && s.can(record.permission) ? { href: `${record.href}/${u.record.id}`, label: `Open ${u.record.number}` }
    : u.type === 'goods_receipt.create' && canReceive ? { href: '/goods-receipts/new', label: 'Enter the goods receipt again' }
    : u.type === 'stock_adjustment.create' && canAdjust ? { href: '/stock-adjustments/new', label: 'Enter the adjustment again' }
    : null;
  const dismiss = () =>
    run(async () => {
      await api(`/sync/actions/${encodeURIComponent(u.key)}/dismiss`, { method: 'POST' });
      toast('Cleared from the list.');
      onDone();
    });

  return (
    <>
      <Drawer
        open
        onClose={onClose}
        title={titleOf(u)}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>Close</Button>
            <Button onClick={() => { setError(''); setAsking(true); }}>Dealt with</Button>
          </>
        }
      >
        <div className="space-y-5 text-sm">
          <div role="group" aria-label="Why it was refused"><Notice tone="warn">{u.reason}</Notice></div>
          <p className="text-muted">Nothing was changed. If it still needs doing, do it again, then clear it here.</p>
          {again && <p><TextLink href={again.href}>{again.label}</TextLink></p>}
          <Facts>
            <Fact label="Done by">{SENT_BY[u.sentBy]}</Fact>
            <Fact label="Warehouse">{u.location}</Fact>
            <Fact label="Happened">{when(u.happenedAt, s.branding.timezone)}</Fact>
            <Fact label="Reached Atlas">{when(u.receivedAt, s.branding.timezone)}</Fact>
            <Fact label="Received by">{u.receiverName}</Fact>
            <Fact label="Note">{u.note}</Fact>
          </Facts>
          {u.lines.length > 0 && (
            <section>
              <h3 className="mb-2 font-semibold text-fg">What was entered</h3>
              <ul className="divide-y divide-line">
                {u.lines.map((l, i) => (
                  <li key={i} className="flex justify-between gap-3 py-2 text-fg">
                    <span className="min-w-0 break-words">{l.product ?? 'Unknown product'}{l.reason && <span className="block text-xs text-muted">{l.reason}</span>}</span>
                    <span className="shrink-0 tabular-nums">{l.quantity == null ? '—' : `${num(l.quantity)} ${l.unit ?? ''}`}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </Drawer>
      <Confirm open={asking} onClose={() => setAsking(false)} onConfirm={dismiss} busy={busy} title="Clear this from the list?" confirmLabel="Clear it">
        <p>Do this once it has been done again, or isn&apos;t needed. It can&apos;t be brought back.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </>
  );
}
