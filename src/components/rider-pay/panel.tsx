/** On a rider's page: how they are paid, what they are owed and for what. Only for whoever pays riders. */
'use client';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Button, DataTable, Dialog, Fact, Facts, Notice, Panel, TextLink } from '@/components/ui';
import { day, exactMoney, when } from '@/lib/format';
import { useSession } from '@/lib/session';
import { PayRiderDialog, RateDialog } from './dialogs';
import { PaidDelivery, rateWords, RiderPayOf, usePayRights } from './types';

export function DeliveriesTable({ rows, currency }: { rows: PaidDelivery[]; currency: string }) {
  const s = useSession();
  return (
    <DataTable<PaidDelivery> rows={rows} loading={false} rowKey={(d) => d.id} rowHref={(d) => `/shipments/${d.id}`}
      columns={[
        { key: 'number', header: 'Delivery', cell: (d) => <><span className="font-medium">{d.number}</span><span className="block text-xs text-muted">{d.receiver}</span></> },
        { key: 'at', header: 'Delivered', cell: (d) => when(d.at, s.branding.timezone) },
        { key: 'amount', header: 'Earned', align: 'right', cell: (d) => <span className="tabular-nums">{d.amount === null ? 'No price yet' : exactMoney(d.amount, currency)}</span> },
      ]}
      empty={<p className="p-5 text-sm text-muted">No deliveries.</p>}
    />
  );
}

export function RiderPay({ id }: { id: string }) {
  const may = usePayRights();
  const { data: r, error, reload } = useGet<RiderPayOf>(may.pay ? `/rider-pay/riders/${id}` : null);
  const [open, setOpen] = useState<'pay' | 'rate' | 'list' | null>(null);
  if (!may.pay) return null;
  const done = () => { setOpen(null); reload(); };
  const count = r ? r.deliveries.length - r.unpriced : 0;
  return (
    <Panel title="Pay" action={r && <span className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => setOpen('rate')}>Change</Button>{r.owed > 0 && <Button size="sm" variant="secondary" onClick={() => setOpen('pay')}>Pay</Button>}</span>}>
      {error && <Notice>{error}</Notice>}
      {r && (
        <Facts>
          <Fact label="Earns">{rateWords(r.rate, r.currency)}{r.rate.own && ' (their own)'}</Fact>
          <Fact label="Owed to them">{exactMoney(r.owed, r.currency)}{r.deliveries.length > 0 && <> · <button type="button" className="text-brand underline-offset-2 hover:underline" onClick={() => setOpen('list')}>{r.deliveries.length} {r.deliveries.length === 1 ? 'delivery' : 'deliveries'}</button></>}</Fact>
          <Fact label="Waits for a price">{r.unpriced > 0 && `${r.unpriced} ${r.unpriced === 1 ? 'delivery' : 'deliveries'}`}</Fact>
          <Fact label="Last paid">{r.payments.data[0] && <TextLink href={`/today/pay/${r.payments.data[0].id}`}>{`${exactMoney(r.payments.data[0].amount, r.currency)}, ${day(r.payments.data[0].paidOn)}`}</TextLink>}</Fact>
        </Facts>
      )}
      {r && open === 'pay' && <PayRiderDialog rider={{ ...r, deliveries: count }} onClose={() => setOpen(null)} onDone={done} />}
      {r && open === 'rate' && <RateDialog rider={r} onClose={() => setOpen(null)} onDone={done} />}
      {r && open === 'list' && <Dialog open title={`What ${r.who} is owed for`} onClose={() => setOpen(null)}><DeliveriesTable rows={r.deliveries} currency={r.currency} /></Dialog>}
    </Panel>
  );
}
