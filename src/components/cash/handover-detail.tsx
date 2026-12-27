/** Cash one driver gave in: two counts, what is missing, and the deliveries it came from. */
'use client';
import { MoreHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Button, Confirm, Fact, Facts, Menu, MenuItem, Notice, Panel, RecordPage, StatCard, StatStrip, Steps, TextLink, Timeline, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { exactMoney, money, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { MissingDialog, SecondCountDialog } from './dialogs';
import { MoneyTable } from './money-table';
import { FullCashHandover, HandoverBadge } from './types';

export function CashHandoverDetail({ id }: { id: string }) {
  const s = useSession();
  const toast = useToast();
  const { data: h, error, reload } = useGet<FullCashHandover>(`/cash/handovers/${id}`);
  const [doing, setDoing] = useState<'count' | 'cancel' | 'brought' | 'letOff' | null>(null);
  const { busy, error: failed, run } = useSave();
  const zone = s.branding.timezone;
  const close = () => setDoing(null), done = () => { close(); reload(); };
  const cancel = () => run(async () => { setDoing(null); await api(`/cash/handovers/${id}/cancel`, { method: 'POST' }); toast('Cancelled. The cash is with the rider again.'); reload(); });
  // Closed by one person, because the team is small or the business chose so: there was no second count.
  const alone = h?.status === 'confirmed' && !h.confirmedBy;
  const you = h?.you, over = h && h.counted !== null && h.expected !== null ? Math.max(0, h.counted - h.expected) : 0;
  return (
    <>
      <RecordPage
        back={{ href: '/today/cash?tab=counts', label: 'Cash' }} title={h ? `Cash from ${h.who}` : 'Cash'} badge={h && <HandoverBadge handover={h} />} subtitle={h && `${h.number} · ${h.deliveries} ${h.deliveries === 1 ? 'delivery' : 'deliveries'}`} error={error} loading={!h}
        steps={h && h.status !== 'cancelled' && <Steps label="Progress" current={h.status === 'waiting' || alone ? 1 : 2} finished={h.status === 'confirmed'} items={[{ label: 'First count', at: when(h.at, zone) }, ...(alone ? [] : [{ label: 'Second count', at: h.confirmedAt ? when(h.confirmedAt, zone) : undefined }]), { label: 'In the office' }]} />}
        actions={you && <>
          {(you.cancel || you.letOff) && <Menu trigger={() => <Button variant="secondary" icon={<MoreHorizontal className="h-4 w-4" />}>More</Button>}>
            {you.cancel && <MenuItem danger onClick={() => setDoing('cancel')}>Cancel this count</MenuItem>}
            {you.letOff && <MenuItem danger onClick={() => setDoing('letOff')}>Let them off</MenuItem>}
          </Menu>}
          {you.confirm && <Button busy={busy} onClick={() => setDoing('count')}>Count it again</Button>}
          {you.paid && <Button onClick={() => setDoing('brought')}>They brought it</Button>}
        </>}
        side={h && (
          <Panel title="Details">
            <Facts>
              <Fact label="From">{h.driverId && s.can('fleet.view') ? <TextLink href={`/drivers/${h.driverId}`}>{h.who}</TextLink> : h.who}</Fact>
              <Fact label={h.status === 'confirmed' && !h.confirmedBy ? 'Counted by' : 'First count by'}>{h.countedBy}</Fact>
              <Fact label="Second count by">{h.confirmedBy}</Fact>
              {s.branches.length > 1 && <Fact label="Branch">{s.branches.find((b) => b.id === h.branchId)?.name}</Fact>}
              <Fact label="Note">{h.note}</Fact>
            </Facts>
          </Panel>
        )}
      >
        {failed && <Notice>{failed}</Notice>}
        {h?.status === 'waiting' && <Notice tone="info">{you!.confirm ? 'Count the cash without asking what the first count was. The amounts show once both counts agree.' : you!.first ? 'Somebody else counts it now. Don’t tell them your number.' : 'A second person has to count it.'}</Notice>}
        {h && h.expected !== null && h.counted !== null && (
          <StatStrip>
            <StatCard label="Collected" value={money(h.expected, h.currency)} hint="At the door" />
            <StatCard label="Counted" value={money(h.counted, h.currency)} hint={h.status !== 'confirmed' ? 'By one person so far' : h.samePerson ? 'By the same person, twice' : h.confirmedBy ? 'By two people' : 'By one person'} />
            <StatCard label={over ? 'Too much' : 'Still missing'} value={money(over || h.short || (h.status === 'waiting' ? Math.max(0, h.expected - h.counted) : 0), h.currency)} hint={h.short ? `${h.who} still owes it` : over ? 'More than was collected' : ' '} tone={h.short ? 'bad' : over ? 'warn' : undefined} />
          </StatStrip>
        )}
        {!!h?.settled.length && <Panel title="What happened with the missing money"><Timeline items={h.settled.map((x, i) => ({ id: String(i), status: x.kind === 'paid' ? 'delivered' : 'cancelled', label: `${exactMoney(x.amount, h.currency)} ${x.kind === 'paid' ? 'brought' : 'let off'}`, at: when(x.at, zone), note: [x.by, x.note].filter(Boolean).join(': ') }))} /></Panel>}
        {h && h.status !== 'cancelled' && <Panel title="Deliveries" pad={false}><MoneyTable rows={h.collections} client /></Panel>}
      </RecordPage>
      {h && doing === 'count' && <SecondCountDialog handover={h} onClose={close} onDone={done} />}
      {h && (doing === 'brought' || doing === 'letOff') && <MissingDialog handover={h} letOff={doing === 'letOff'} onClose={close} onDone={done} />}
      <Confirm open={doing === 'cancel'} onClose={close} onConfirm={cancel} title="Cancel this count?" confirmLabel="Cancel the count" danger>The cash is with the rider again, as if it was never given in. Then it can be counted from the start.</Confirm>
    </>
  );
}
