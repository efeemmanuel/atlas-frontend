/** One bill from Atlas: read it, print it, and say it is paid. */
'use client';
import { HandCoins, Printer } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { InvoicePaper } from '@/components/billing/invoice-paper';
import { PayDialog } from '@/components/billing/pay-dialog';
import { Invoice, InvoiceBadge, METHODS } from '@/components/billing/types';
import { useGet } from '@/components/platform/types';
import { Button, Notice, Panel, RecordPage, useToast } from '@/components/ui';
import { day, exactMoney } from '@/lib/format';
import { useSession } from '@/lib/session';

export default function BillPage() {
  const { id } = useParams<{ id: string }>();
  return <Bill key={useRouter().bfcacheId} id={id} />;
}

function Bill({ id }: { id: string }) {
  const s = useSession();
  const toast = useToast();
  const { data: i, error, loading, set } = useGet<Invoice>(`/billing/invoices/${id}`);
  const today = useGet<{ today: string }>('/billing').data?.today;
  const [telling, setTelling] = useState(false);
  // Someone from Atlas working in here records the payment on their own screens instead.
  const may = i?.status === 'open' && !!today && s.can('billing.manage') && !s.platform;
  return (
    <>
      <RecordPage
        back={{ href: '/billing', label: 'Your Atlas plan' }}
        title={i?.number ?? 'Bill'}
        badge={i && <InvoiceBadge invoice={i} />}
        subtitle={i && (i.status === 'open' ? `Pay by ${day(i.dueOn)}` : `Made ${day(i.issuedOn)}`)}
        error={error}
        loading={loading}
        actions={i && <><Button variant={may && !i.notice ? 'secondary' : 'primary'} icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print or save as PDF</Button>{may && !i.notice && <Button icon={<HandCoins className="h-4 w-4" />} onClick={() => setTelling(true)}>I have paid</Button>}</>}
        side={i && i.payments.length > 0 && <Panel title="Payments"><ul className="-my-1 divide-y divide-line">{i.payments.map((p) => <li key={p.id} className="py-3 text-sm"><span className="font-semibold tabular-nums text-fg">{exactMoney(p.amount, i.currency)}</span><p className="text-xs text-muted">{METHODS[p.method] ?? p.method}, {day(p.paidOn)}{p.reference && `. Ref ${p.reference}`}</p></li>)}</ul></Panel>}
      >
        {i && (
          <>
            {i.notice && <Notice tone="info" title={`You told Atlas ${exactMoney(i.notice.amount, i.currency)} was paid on ${day(i.notice.paidOn)}`}><p>{i.noticeBy && `Sent by ${i.noticeBy}. `}It shows as paid once Atlas has found the money.</p></Notice>}
            {i.status === 'void' && <Notice tone="info" title="Cancelled">You don&apos;t have to pay this one.</Notice>}
            <InvoicePaper invoice={i} />
          </>
        )}
      </RecordPage>
      {i && today && telling && <PayDialog invoice={i} side="business" today={today} onClose={() => setTelling(false)} onDone={(next) => { set(next); setTelling(false); toast('Thank you. Atlas will check for the money.'); }} />}
    </>
  );
}
