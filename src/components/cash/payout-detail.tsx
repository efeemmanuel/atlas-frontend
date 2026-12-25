/** One payment to a client, and the deliveries it was for. */
'use client';
import { Printer } from 'lucide-react';
import { useState } from 'react';
import { METHODS } from '@/components/billing/types';
import { useGet } from '@/components/platform/types';
import { Badge, Button, Fact, Facts, Notice, Panel, RecordPage, TextLink } from '@/components/ui';
import { day, exactMoney } from '@/lib/format';
import { useSession } from '@/lib/session';
import { TakeBackDialog } from './dialogs';
import { MoneyTable } from './money-table';
import { FullPayout, useCashRights } from './types';

export function PayoutDetail({ id }: { id: string }) {
  const s = useSession();
  const may = useCashRights();
  const { data: o, error, reload } = useGet<FullPayout>(`/cash/payouts/${id}`);
  const [open, setOpen] = useState(false);
  return (
    <>
      <RecordPage
        back={{ href: '/today/cash?tab=payments', label: 'Cash' }} title={o ? `${exactMoney(o.amount, o.currency)} to ${o.client}` : 'Payment'} badge={o && (o.reversedAt ? <Badge>Taken back</Badge> : <Badge tone="ok">Paid</Badge>)} subtitle={o && `${o.number} · ${day(o.paidOn)}`} error={error} loading={!o}
        actions={o && <>
          {may.forgive && !o.reversedAt && <Button variant="secondary" onClick={() => setOpen(true)}>Take back</Button>}
          <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print</Button>
        </>}
      >
        {o?.reversedAt && <Notice tone="warn" title={`Taken back by ${o.reversedBy ?? 'somebody'}`}>{o.reverseReason}</Notice>}
        {o && (
          <div className="paper space-y-4">
            <Panel title={`${s.branding.name}, payment ${o.number}`}>
              <Facts>
                <Fact label="Client">{s.can('partners.view') ? <TextLink href={`/customers/${o.customerPartnerId}`}>{o.client}</TextLink> : o.client}</Fact>
                <Fact label="Amount">{exactMoney(o.amount, o.currency)}</Fact>
                <Fact label="Paid on">{day(o.paidOn)}</Fact>
                <Fact label="How">{METHODS[o.method]}</Fact>
                <Fact label="Reference">{o.reference}</Fact>
                <Fact label="Paid by">{o.paidBy}</Fact>
                <Fact label="Note">{o.note}</Fact>
              </Facts>
            </Panel>
            <Panel title="What it was for" pad={false}><MoneyTable rows={o.collections} /></Panel>
          </div>
        )}
      </RecordPage>
      {o && open && <TakeBackDialog payout={o} onClose={() => setOpen(false)} onDone={() => { setOpen(false); reload(); }} />}
    </>
  );
}
