/** What this business pays Atlas: what is owed now, how to pay it, and every bill. */
'use client';
import { CalendarClock, Check, Copy, Wallet } from 'lucide-react';
import { useState } from 'react';
import { InvoiceTable } from '@/components/billing/invoice-table';
import { Lines } from '@/components/billing/invoice-paper';
import { Owing, owingText, Seller, Sums } from '@/components/billing/types';
import { priceOf, useGet } from '@/components/platform/types';
import { Button, Fact, Facts, Notice, PageHeader, Panel, Skeleton, StatCard, useUrlFilters } from '@/components/ui';
import { day } from '@/lib/format';

interface Mine { plan: string | null; price: number; period: string | null; currency: string; owing: Owing[]; next: (Sums & { on: string }) | null; seller: Seller; today: string }

export default function BillsPage() {
  const { data: b, error } = useGet<Mine>('/billing');
  const F = useUrlFilters({ status: '', q: '' });
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(b!.seller.accountNumber).then(() => setCopied(true), () => null);
  const oldest = b?.owing.map((o) => o.oldestDue).sort()[0];
  const late = !!oldest && !!b && oldest < b.today;
  const s = b?.seller;
  return (
    <div>
      <PageHeader title="Atlas bills" subtitle="What your business pays for Atlas" />
      {error && <div className="mb-4"><Notice>{error}</Notice></div>}
      {!b && !error && <Skeleton className="h-64 w-full" />}
      {b && s && (
        <>
          <div className="mb-5 grid gap-4 sm:grid-cols-3">
            <StatCard label="To pay now" value={b.owing.length ? owingText(b.owing) : 'Nothing'} hint={oldest ? (late ? `Was due ${day(oldest)}` : `Pay by ${day(oldest)}`) : 'You are up to date'} tone={late ? 'bad' : undefined} icon={<Wallet />} />
            <StatCard label="Your plan" value={b.plan ?? 'No plan'} hint={b.plan ? priceOf(b) : undefined} />
            <StatCard label="Next bill" value={b.next ? day(b.next.on) : 'None planned'} hint={b.next ? 'Made on this day' : undefined} icon={<CalendarClock />} />
          </div>
          <div className="grid items-start gap-5 lg:grid-cols-3">
            <div className="min-w-0 lg:col-span-2"><InvoiceTable side="business" F={F} title="Bills" /></div>
            <div className="space-y-5">
              {(s.accountNumber || s.instructions) && (
                <Panel title="How to pay">
                  <Facts>
                    <Fact label="Bank">{s.bankName}</Fact>
                    <Fact label="Account name">{s.accountName}</Fact>
                    <Fact label="Account number">{s.accountNumber && <span className="flex flex-wrap items-center gap-2"><span className="tabular-nums">{s.accountNumber}</span><Button size="sm" variant="secondary" icon={copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} onClick={copy}>{copied ? 'Copied' : 'Copy'}</Button></span>}</Fact>
                  </Facts>
                  {s.instructions && <p className="mt-4 whitespace-pre-line text-sm text-muted">{s.instructions}</p>}
                  <p className="mt-4 text-xs text-muted">Use the invoice number as the reference. Then open the bill and tell us you have paid.</p>
                </Panel>
              )}
              {b.next && <Panel title="Your next bill"><p className="text-sm text-muted">{day(b.next.on)}</p><Lines {...b.next} /></Panel>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
