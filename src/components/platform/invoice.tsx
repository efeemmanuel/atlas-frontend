/** One invoice, for the people who run Atlas: what it says, what came in, and what to do next. */
'use client';
import { Ban, HandCoins, Mail, MoreVertical, Pencil, Printer } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { InvoicePaper } from '@/components/billing/invoice-paper';
import { PayDialog } from '@/components/billing/pay-dialog';
import { Invoice, InvoiceBadge, METHODS, Payment } from '@/components/billing/types';
import { Badge, Button, Confirm, Fact, Facts, FormDialog, Menu, MenuItem, Notice, Panel, RecordPage, Textarea, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, exactMoney, todayIn, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { usePlatform } from './session';
import { useGet } from './types';

export function PlatformInvoice({ id }: { id: string }) {
  const router = useRouter();
  const { can } = usePlatform();
  const toast = useToast();
  const { data: i, error, loading, set } = useGet<Invoice>(`/platform/billing/invoices/${id}`);
  const zone = useGet<{ timezone: string }>('/platform/billing/settings').data?.timezone;
  const [asking, setAsking] = useState<'pay' | 'void' | 'missing' | 'send' | Payment | null>(null);
  const [reason, setReason] = useState('');
  const save = useSave();
  const ask = (a: typeof asking) => {
    save.setError('');
    setReason('');
    setAsking(a);
  };
  const act = (path: string, method: string, body: object | undefined, done: string) =>
    save.run(async () => {
      const r = await api(`/platform/billing/${path}`, { method, body });
      if (r.id) set(r);
      toast(done || r.message);
      setAsking(null);
    });
  const open = i?.status === 'open';
  const reversing = asking && typeof asking === 'object' ? asking : null;

  return (
    <>
      <RecordPage
        back={{ href: '/platform/billing', label: 'Billing' }}
        title={i?.number ?? 'Invoice'}
        badge={i && <InvoiceBadge invoice={i} />}
        subtitle={i && (can('businesses.view') ? <TextLink href={`/platform/tenants/${i.tenantId}?tab=billing`}>{i.tenant}</TextLink> : i.tenant)}
        error={error}
        loading={loading}
        actions={i && (
          <>
            {open && can('billing.record') && <Button icon={<HandCoins className="h-4 w-4" />} onClick={() => ask('pay')}>Record payment</Button>}
            {open && can('billing.manage') && <Button variant="secondary" icon={<Mail className="h-4 w-4" />} onClick={() => ask('send')}>Email it</Button>}
            <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print or save as PDF</Button>
            {open && can('billing.manage') && (
              <Menu trigger={() => <Button variant="ghost" size="icon" aria-label="More" icon={<MoreVertical className="h-4 w-4" />} />}>
                <MenuItem icon={<Pencil />} onClick={() => router.push(`/platform/billing/${id}/edit`)}>{i.paid ? 'Give more time' : 'Change it'}</MenuItem>
                {!i.paid && <MenuItem icon={<Ban />} danger onClick={() => ask('void')}>Cancel it</MenuItem>}
              </Menu>
            )}
          </>
        )}
        side={i && (
          <>
            <Panel title="Payments">
              {i.payments.length ? (
                <ul className="-my-1 divide-y divide-line">
                  {i.payments.map((p) => (
                    <li key={p.id} className="py-3 text-sm">
                      <div className="flex items-start justify-between gap-3">
                        <span className={`font-semibold tabular-nums ${p.reversedAt ? 'text-muted line-through' : 'text-fg'}`}>{exactMoney(p.amount, i.currency)}</span>
                        {p.reversedAt ? <Badge tone="neutral">Reversed</Badge> : can('billing.record') && i.status !== 'void' && <Button size="sm" variant="ghost" onClick={() => ask(p)}>Reverse</Button>}
                      </div>
                      <p className="text-xs text-muted">{METHODS[p.method] ?? p.method}, {day(p.paidOn)}{p.reference && `. Ref ${p.reference}`}</p>
                      <p className="text-xs text-muted">Recorded by {p.recordedBy}</p>
                      {p.note && <p className="mt-1 text-xs text-fg">{p.note}</p>}
                      {p.reversedAt && <p className="mt-1 text-xs text-fg">Reversed by {p.reversedBy}: {p.reverseReason}</p>}
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted">Nothing received yet.</p>}
            </Panel>
            <Panel title="About it">
              <Facts>
                <Fact label="Made by">{i.createdBy ?? 'Atlas, by itself'}</Fact>
                <Fact label="Last emailed">{i.emailedAt ? when(i.emailedAt) : 'Not yet'}</Fact>
              </Facts>
            </Panel>
          </>
        )}
      >
        {i && (
          <>
            {i.notice && (
              <Notice tone="info" title={`${i.noticeBy ?? i.tenant} says ${exactMoney(i.notice.amount, i.currency)} was paid on ${day(i.notice.paidOn)}`}>
                {(i.notice.reference || i.notice.note) && <p>{[i.notice.reference && `Reference: ${i.notice.reference}`, i.notice.note].filter(Boolean).join('. ')}</p>}
                {can('billing.record') && <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" onClick={() => ask('pay')}>It came in</Button><Button size="sm" variant="secondary" onClick={() => ask('missing')}>Not found</Button></div>}
              </Notice>
            )}
            {i.status === 'void' && <Notice tone="warn" title="Cancelled">{i.voidReason}</Notice>}
            <InvoicePaper invoice={i} />
          </>
        )}
      </RecordPage>
      {i && asking === 'pay' && <PayDialog invoice={i} side="atlas" today={todayIn(zone)} onClose={() => setAsking(null)} onDone={(next) => { set(next); setAsking(null); toast(next.status === 'paid' ? `${i.number} is paid.` : 'Payment recorded.'); }} />}
      <Confirm open={asking === 'send'} onClose={() => setAsking(null)} onConfirm={() => act(`invoices/${id}/send`, 'POST', undefined, '')} title={`Email ${i?.number} to ${i?.tenant}?`} confirmLabel="Send" busy={save.busy}>
        <p>It goes to their billing email, or to the owner if they have none.</p>
        {save.error && <div className="mt-3"><Notice>{save.error}</Notice></div>}
      </Confirm>
      <Confirm open={asking === 'missing'} onClose={() => setAsking(null)} onConfirm={() => act(`invoices/${id}/notice`, 'DELETE', undefined, 'Marked as not found.')} title="The money isn't there?" confirmLabel="Not found" busy={save.busy}>
        <p>{i?.number} goes back to unpaid and reminders start again. {i?.tenant} can tell you again.</p>
        {save.error && <div className="mt-3"><Notice>{save.error}</Notice></div>}
      </Confirm>
      {(asking === 'void' || reversing) && (
        <FormDialog title={reversing ? `Reverse ${exactMoney(reversing.amount, i!.currency)}?` : `Cancel ${i?.number}?`} onClose={() => setAsking(null)} onSubmit={() => (reversing ? act(`payments/${reversing.id}/reverse`, 'POST', { reason }, 'Payment reversed.') : act(`invoices/${id}/void`, 'POST', { reason }, `${i!.number} is cancelled.`))} submitLabel={reversing ? 'Reverse payment' : 'Cancel invoice'} danger busy={save.busy} error={save.error}>
          <p className="text-sm text-muted">{reversing ? 'The invoice is owed again. The payment stays on record as reversed.' : 'Nobody has to pay it any more. It stays on record with its number.'}</p>
          <Textarea label="Why?" required minLength={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </FormDialog>
      )}
    </>
  );
}
