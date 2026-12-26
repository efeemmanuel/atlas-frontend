/** One payment to a rider, and the deliveries it was for. */
'use client';
import { Printer } from 'lucide-react';
import { useState } from 'react';
import { METHODS } from '@/components/billing/types';
import { useGet } from '@/components/platform/types';
import { Badge, Button, Fact, Facts, Notice, Panel, RecordPage, TextLink } from '@/components/ui';
import { day, exactMoney } from '@/lib/format';
import { useSession } from '@/lib/session';
import { TakeBackPayDialog } from './dialogs';
import { DeliveriesTable } from './panel';
import { FullRiderPayment, usePayRights } from './types';

export function RiderPaymentDetail({ id }: { id: string }) {
  const s = useSession();
  const may = usePayRights();
  const { data: o, error, reload } = useGet<FullRiderPayment>(`/rider-pay/payments/${id}`);
  const [open, setOpen] = useState(false);
  return (
    <>
      <RecordPage
        back={{ href: '/today/pay?show=paid', label: 'Rider pay' }} title={o ? `${exactMoney(o.amount, o.currency)} to ${o.who}` : 'Payment'} badge={o && (o.reversedAt ? <Badge>Taken back</Badge> : <Badge tone="ok">Paid</Badge>)} subtitle={o && `${o.number} · ${day(o.paidOn)}`} error={error} loading={!o}
        actions={o && <>
          {may.takeBack && !o.reversedAt && <Button variant="secondary" onClick={() => setOpen(true)}>Take back</Button>}
          <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print</Button>
        </>}
      >
        {o?.reversedAt && <Notice tone="warn" title={`Taken back by ${o.reversedBy ?? 'somebody'}`}>{o.reverseReason}</Notice>}
        {o && (
          <div className="paper space-y-4">
            <Panel title={`${s.branding.name}, payment ${o.number}`}>
              <Facts>
                <Fact label="Rider">{s.can('drivers.view') ? <TextLink href={`/drivers/${o.driverId}`}>{o.who}</TextLink> : o.who}</Fact>
                <Fact label="Amount">{exactMoney(o.amount, o.currency)}</Fact>
                <Fact label="Paid on">{day(o.paidOn)}</Fact>
                <Fact label="How">{METHODS[o.method]}</Fact>
                <Fact label="Reference">{o.reference}</Fact>
                <Fact label="Paid by">{o.paidBy}</Fact>
                <Fact label="Note">{o.note}</Fact>
              </Facts>
            </Panel>
            <Panel title="What it was for" pad={false}><DeliveriesTable rows={o.deliveries} currency={o.currency} /></Panel>
          </div>
        )}
      </RecordPage>
      {o && open && <TakeBackPayDialog payment={o} onClose={() => setOpen(false)} onDone={() => { setOpen(false); reload(); }} />}
    </>
  );
}
