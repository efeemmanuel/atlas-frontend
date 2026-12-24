/** One invoice: the paper the customer gets, what came in, and for those who may know, what it earned. */
'use client';
import { Ban, HandCoins, Mail, Printer } from 'lucide-react';
import { useState } from 'react';
import { InvoicePaper } from '@/components/billing/invoice-paper';
import { METHODS } from '@/components/billing/types';
import { useGet } from '@/components/platform/types';
import { Badge, Button, Confirm, Fact, Facts, FormDialog, Notice, Panel, RecordPage, Textarea, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, exactMoney, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { PayDialog, ReverseDialog } from './pay-dialog';
import { FullSalesInvoice, InvoicePayment, SalesBadge, SalesLine, useInvoiceRights } from './types';

export function InvoiceDetail({ id }: { id: string }) {
  const s = useSession();
  const may = useInvoiceRights();
  const toast = useToast();
  const { data: i, error, loading, set, reload } = useGet<FullSalesInvoice>(`/invoices/${id}`);
  const [asking, setAsking] = useState<'pay' | 'void' | 'send' | InvoicePayment | null>(null);
  const [reason, setReason] = useState('');
  const save = useSave();
  const ask = (a: typeof asking) => { save.setError(''); setReason(''); setAsking(a); };
  const act = (action: 'void' | 'email', done: string, body?: object) => save.run(async () => {
    set(await api(`/invoices/${id}/${action}`, { method: 'POST', body }));
    toast(done);
    setAsking(null);
  });
  const again = () => { setAsking(null); reload(); };
  const open = i?.status === 'open';
  const seesCustomers = s.moduleOn('customers') && s.can('partners.view');
  return (
    <>
      <RecordPage
        back={{ href: '/invoices', label: 'Invoices' }}
        title={i?.number ?? 'Invoice'}
        badge={i && <SalesBadge invoice={i} />}
        subtitle={i && (seesCustomers ? <TextLink href={`/customers/${i.customerPartnerId}`}>{i.customer}</TextLink> : i.customer)}
        error={error}
        loading={loading && !i}
        actions={i && (
          <>
            {open && i.paid === 0 && may.cancel && <Button variant="ghost" icon={<Ban className="h-4 w-4" />} onClick={() => ask('void')}>Cancel it</Button>}
            <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print or save as PDF</Button>
            {i.status !== 'void' && may.make && <Button variant="secondary" icon={<Mail className="h-4 w-4" />} onClick={() => ask('send')}>Email it</Button>}
            {open && may.pay && <Button icon={<HandCoins className="h-4 w-4" />} onClick={() => ask('pay')}>Record payment</Button>}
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
                        {p.reversedAt ? <Badge tone="neutral">Reversed</Badge> : may.reverse && <Button size="sm" variant="ghost" onClick={() => ask(p)}>Reverse</Button>}
                      </div>
                      <p className="text-xs text-muted">{METHODS[p.method] ?? p.method}, {day(p.paidOn)}{p.reference && `. Ref ${p.reference}`}{p.whole > p.amount && `. Part of ${exactMoney(p.whole, i.currency)}`}</p>
                      <p className="text-xs text-muted">{p.number}, recorded by {p.recordedBy}</p>
                      {p.note && <p className="mt-1 text-xs text-fg">{p.note}</p>}
                      {p.reversedAt && <p className="mt-1 text-xs text-muted">Reversed by {p.reversedBy}: {p.reverseReason}</p>}
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted">Nothing came in yet.</p>}
              {open && <p className="mt-3 flex justify-between border-t border-line pt-3 text-sm text-muted">Left to pay <span className="font-semibold tabular-nums text-fg">{exactMoney(i.left, i.currency)}</span></p>}
            </Panel>
            {s.can('private.costs') && i.status !== 'void' && <Profit lines={i.lines} currency={i.currency} />}
            <Panel title="Details">
              <Facts>
                <Fact label="Order">{i.order && (s.moduleOn('orders') && s.can('orders.view') ? <TextLink href={`/orders/${i.orderId}`}>{i.order}</TextLink> : i.order)}</Fact>
                <Fact label="Branch">{s.branches.length > 1 && s.branches.find((b) => b.id === i.branchId)?.name}</Fact>
                <Fact label="Made by">{i.by}, {when(i.createdAt, s.branding.timezone)}</Fact>
                <Fact label="Emailed">{i.emailedAt && when(i.emailedAt, s.branding.timezone)}</Fact>
              </Facts>
            </Panel>
          </>
        )}
      >
        {i && (
          <>
            {i.status === 'void' && <Notice tone="neutral" title={`Cancelled by ${i.voidedBy}`}>{i.voidReason}</Notice>}
            <InvoicePaper invoice={{ ...i, billTo: [i.billTo.name, i.billTo.address, i.billTo.taxId && `Tax ID ${i.billTo.taxId}`].filter(Boolean).join('\n'), periodFrom: null, periodTo: null, note: i.note ?? '' }} />
          </>
        )}
      </RecordPage>
      {i && asking === 'pay' && <PayDialog customer={{ id: i.customerPartnerId, label: i.customer }} invoice={i} onClose={() => setAsking(null)} onDone={again} />}
      {i && asking && typeof asking === 'object' && <ReverseDialog payment={asking} currency={i.currency} onClose={() => setAsking(null)} onDone={again} />}
      <Confirm open={asking === 'send'} onClose={() => setAsking(null)} onConfirm={() => act('email', 'On its way to the customer.')} title={`Email ${i?.number} to ${i?.customer}?`} confirmLabel="Email it" busy={save.busy}>
        {i?.emailedAt && <p>It was already emailed on {when(i.emailedAt, s.branding.timezone)}.</p>}
        <p>They get what is left to pay, by when, and your bank details.</p>
        {i && !i.seller.accountNumber && <div className="mt-3"><Notice tone="warn">Your bank account isn&apos;t filled in yet, so they won&apos;t know where to pay. Add it under Settings, Invoices.</Notice></div>}
        {save.error && <div className="mt-3"><Notice>{save.error}</Notice></div>}
      </Confirm>
      {asking === 'void' && (
        <FormDialog title={`Cancel ${i?.number}?`} onClose={() => setAsking(null)} onSubmit={() => act('void', `${i?.number} cancelled.`, { reason })} submitLabel="Cancel invoice" danger busy={save.busy} error={save.error}>
          <p className="text-sm text-muted">It stays in the list, marked as cancelled. What was on it can go on a new invoice.</p>
          <Textarea label="Why" required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </FormDialog>
      )}
    </>
  );
}

/** Before tax, and only over lines whose cost is known. */
function Profit({ lines, currency }: { lines: SalesLine[]; currency: string }) {
  const goods = lines.filter((l) => l.productId), known = goods.filter((l) => l.unitCost !== null);
  if (!goods.length) return null;
  const sold = known.reduce((t, l) => t + l.amount, 0), cost = known.reduce((t, l) => t + l.quantity * (l.unitCost ?? 0), 0), profit = sold - cost;
  return (
    <Panel title="What it earned">
      {known.length ? (
        <>
          <Facts>
            <Fact label="Goods cost you">{exactMoney(cost, currency)}</Fact>
            <Fact label="Profit before tax"><span className={`font-semibold ${profit < 0 ? 'text-bad' : 'text-ok'}`}>{exactMoney(profit, currency)}{sold > 0 && ` (${Math.round((profit / sold) * 100)}%)`}</span></Fact>
          </Facts>
          {known.length < goods.length && <p className="mt-3 text-xs text-muted">Leaves out {goods.length - known.length} {goods.length - known.length === 1 ? 'product' : 'products'} without a cost price.</p>}
        </>
      ) : <p className="text-sm text-muted">These products have no cost price yet. Enter what they cost when you receive goods, or under Products, Prices.</p>}
    </Panel>
  );
}
