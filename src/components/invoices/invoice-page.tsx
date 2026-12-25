/** What a customer sees of their invoice, without signing in. Once it is paid, the same page is the receipt. */
'use client';
import { Copy, Printer } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import { InvoicePaper } from '@/components/billing/invoice-paper';
import { METHODS, Seller } from '@/components/billing/types';
import { useLive } from '@/components/command/data';
import { Button, EmptyState, Notice, Panel, Skeleton, useToast } from '@/components/ui';
import { DEFAULT_BRAND } from '@/lib/appearance';
import { day, exactMoney } from '@/lib/format';
import { billedTo, FullSalesInvoice } from './types';

interface Page {
  business: { name: string; logoUrl: string | null; brandColor: string | null };
  invoice: Pick<FullSalesInvoice, 'number' | 'status' | 'overdue' | 'billTo' | 'issuedOn' | 'dueOn' | 'currency' | 'taxName' | 'taxRate' | 'subtotal' | 'tax' | 'total' | 'paid' | 'left' | 'note'> & { lines: { text: string; quantity: number; unitPrice: number; amount: number }[]; seller: Seller };
  payments: { amount: number; method: string; paidOn: string }[];
}

export function CustomerInvoicePage() {
  const { token } = useParams<{ token: string }>();
  const toast = useToast();
  const { data: x, error } = useLive<Page>(`/invoice-page/${token}`, 60);
  const brand = x?.business.brandColor;
  useEffect(() => {
    if (x) document.documentElement.style.setProperty('--brand', brand ?? DEFAULT_BRAND);
  }, [x, brand]);
  if (!x) return error ? <Panel><EmptyState title="Can't show this">{error}</EmptyState></Panel> : <Panel><Skeleton className="h-96 w-full" /></Panel>;
  const { invoice: i, business: b } = x;
  const cash = (n: number) => exactMoney(n, i.currency);
  const account = i.seller.accountNumber;
  const [title, note] =
    i.status === 'paid' ? ['Paid. Thank you.', `${cash(i.paid)} for ${i.number}. This page is your receipt.`]
    : i.status === 'void' ? ['Cancelled', `Nothing to pay. Contact ${b.name} if you did not expect this.`]
    : [`${cash(i.left)} to pay`, `${i.overdue ? 'It was due on' : 'By'} ${day(i.dueOn)}, to ${b.name}.`];
  return (
    <div className="space-y-4">
      {error && <Notice tone="warn">No connection right now. This is the last we heard.</Notice>}
      <Panel>
        <h1 className="text-3xl font-semibold tracking-tight text-fg">{title}</h1>
        <p className="mt-1 text-sm text-muted">{note}</p>
        {x.payments.length > 0 && <ul className="mt-4 space-y-1 border-t border-line pt-4 text-sm text-fg">{x.payments.map((p, n) => <li key={n}>{cash(p.amount)} received on {day(p.paidOn)}, {(METHODS[p.method] ?? p.method).toLowerCase()}</li>)}</ul>}
        <div className="mt-5 flex flex-wrap gap-2">
          {i.status === 'open' && account && <Button icon={<Copy className="h-4 w-4" />} onClick={() => navigator.clipboard.writeText(account).then(() => toast('Account number copied.'), () => toast('Copy it from the invoice below.', 'bad'))}>Copy the account number</Button>}
          <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print or save as PDF</Button>
        </div>
      </Panel>
      <InvoicePaper logoUrl={b.logoUrl} invoice={{ ...i, billTo: billedTo(i), periodFrom: null, periodTo: null, note: i.note ?? '' }} />
    </div>
  );
}
