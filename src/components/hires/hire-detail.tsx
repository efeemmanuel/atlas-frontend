/** One vehicle given out: who has it, what they owe, each payment day and what came in. */
'use client';
import { HandCoins, MoreHorizontal } from 'lucide-react';
import { useState } from 'react';
import { METHODS } from '@/components/billing/types';
import { useGet } from '@/components/platform/types';
import { Badge, Button, DataTable, Fact, Facts, Menu, MenuItem, Notice, Panel, RecordPage, StatCard, StatStrip, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, exactMoney, money, words } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { ChangeHireDialog, EndHireDialog, PayHireDialog, WhyDialog } from './dialogs';
import { FullHire, HireBadge, HireDay, HirePaid, terms, useHireRights, whoHref } from './types';

type Doing = { what: 'pay' | 'end' | 'change' } | { what: 'letOff'; day: HireDay } | { what: 'reverse'; payment: HirePaid };

export function HireDetail({ id }: { id: string }) {
  const s = useSession();
  const may = useHireRights();
  const toast = useToast();
  const { data: h, error, reload } = useGet<FullHire>(`/hires/${id}`);
  const [doing, setDoing] = useState<Doing | null>(null);
  const { busy, error: failed, run } = useSave();
  const close = () => setDoing(null), done = () => { close(); reload(); };
  const askAgain = (c: HireDay) => run(async () => { await api(`/hires/${id}/charges/${c.id}/ask-again`, { method: 'POST' }); toast('It is owed again.'); reload(); });
  const running = h?.status === 'running';
  const canPay = may.pay && !!h && (h.owed > 0 || !!h.nextDueOn);
  const cash = (n: number) => exactMoney(n, h!.currency);

  return (
    <>
      <RecordPage
        back={{ href: '/vehicles/given-out', label: 'Given out' }} title={h ? `${h.vehicle} with ${h.who}` : 'Vehicle given out'} badge={h && <HireBadge hire={h} />} subtitle={h && `${h.number} · ${terms(h)}`} error={error} loading={!h}
        actions={h && <>
          {running && may.manage && <Menu trigger={() => <Button variant="secondary" icon={<MoreHorizontal className="h-4 w-4" />}>Change</Button>}>
            <MenuItem onClick={() => setDoing({ what: 'change' })}>Change what was agreed</MenuItem>
            <MenuItem onClick={() => setDoing({ what: 'end' })}>It came back</MenuItem>
          </Menu>}
          {canPay && <Button icon={<HandCoins className="h-4 w-4" />} onClick={() => setDoing({ what: 'pay' })}>Record payment</Button>}
        </>}
        side={h && (
          <Panel title="What was agreed">
            <Facts>
              <Fact label={h.to === 'client' ? 'Client' : 'Driver'}><TextLink href={whoHref(h)}>{h.who}</TextLink></Fact>
              <Fact label="Vehicle"><TextLink href={`/vehicles/${h.vehicleId}`}>{h.vehicle}</TextLink><span className="block text-xs font-normal text-muted">{words(h.vehicleType)}</span></Fact>
              <Fact label="Driven by">{h.drivenBy && <TextLink href={`/drivers/${h.drivenBy.id}`}>{h.drivenBy.name}</TextLink>}</Fact>
              <Fact label="They pay">{terms(h)}</Fact>
              <Fact label="Went out">{day(h.startsOn)}</Fact>
              <Fact label="First payment day">{day(h.firstDueOn)}</Fact>
              <Fact label="Should be back">{running ? (h.endsOn ? day(h.endsOn) : 'Until you take it back') : null}</Fact>
              <Fact label="Came back">{h.endedOn && day(h.endedOn)}</Fact>
              {s.branches.length > 1 && <Fact label="Branch">{s.branches.find((b) => b.id === h.branchId)?.name ?? '—'}</Fact>}
              <Fact label="Given out by">{h.by}</Fact>
              <Fact label="Taken back by">{h.endedBy}</Fact>
            </Facts>
            {(h.note || h.endNote) && <p className="mt-5 whitespace-pre-line border-t border-line pt-4 text-sm text-muted">{[h.note, h.endNote].filter(Boolean).join('\n')}</p>}
          </Panel>
        )}
      >
        {failed && <Notice>{failed}</Notice>}
        {h && (
          <>
            {h.backLate && <Notice tone="warn" title={`It should have come back on ${day(h.endsOn!)}.`}>No payment days come after that date. Write down that it came back, or agree on a new day.</Notice>}
            <StatStrip>
              <StatCard label="Owes now" value={money(h.owed, h.currency)} hint={h.late ? `${cash(h.late)} of it late` : h.owed ? 'Due today' : 'Nothing at the moment'} tone={h.late ? 'bad' : undefined} />
              <StatCard label="Next payment day" value={h.nextDueOn ? day(h.nextDueOn) : '—'} hint={h.nextDueOn ? cash(h.amount) : running ? 'No more days agreed' : 'It came back'} />
              <StatCard label="Paid so far" value={money(h.paid, h.currency)} hint={h.letOff ? `${cash(h.letOff)} let off` : ' '} />
            </StatStrip>
            <Panel title="Payment days" pad={false} action={h.days > h.charges.length && <span className="text-xs text-muted">The last {h.charges.length} of {h.days}</span>}>
              <DataTable<HireDay>
                rows={h.charges} rowKey={(c) => c.id}
                columns={[
                  { key: 'due', header: 'Day', cell: (c) => <><span className="font-medium">{day(c.dueOn)}</span>{c.last && <span className="block text-xs text-muted">For the last days</span>}{c.letOffReason && <span className="block text-xs text-muted">{c.letOffReason} ({c.letOffBy})</span>}</> },
                  { key: 'amount', header: 'To pay', align: 'right', cell: (c) => <span className="tabular-nums">{cash(c.amount)}</span> },
                  { key: 'paid', header: 'Paid', align: 'right', cell: (c) => <span className="tabular-nums">{c.paid ? cash(c.paid) : '—'}</span> },
                  { key: 'status', header: 'Status', cell: (c) => (c.status === 'paid' ? <Badge tone="ok">Paid</Badge> : c.status === 'let_off' ? <Badge>Let off</Badge> : c.late ? <Badge tone="bad">Late</Badge> : c.coming ? <Badge>Not yet</Badge> : <Badge tone="warn">Due today</Badge>) },
                  ...(may.forgive ? [{ key: 'do', header: '', align: 'right' as const, cell: (c: HireDay) => (c.status === 'let_off' ? <Button size="sm" variant="ghost" busy={busy} onClick={() => askAgain(c)}>Ask again</Button> : c.status === 'open' && <Button size="sm" variant="ghost" onClick={() => setDoing({ what: 'letOff', day: c })}>Let off</Button>) }] : []),
                ]}
                empty={<p className="p-5 text-sm text-muted">{h.nextDueOn ? `The first one is ${day(h.nextDueOn)}.` : 'There were no payment days.'}</p>}
              />
            </Panel>
            <Panel title="What came in" pad={false}>
              <DataTable<HirePaid>
                rows={h.payments} rowKey={(p) => p.id}
                columns={[
                  { key: 'number', header: 'Payment', cell: (p) => <><span className={p.reversedAt ? 'text-muted line-through' : 'font-medium'}>{p.number}</span>{(p.reverseReason || p.note) && <span className="block text-xs text-muted">{p.reverseReason ? `Taken back: ${p.reverseReason}` : p.note}</span>}</> },
                  { key: 'on', header: 'Paid on', cell: (p) => day(p.paidOn) },
                  { key: 'how', header: 'How', keep: true, cell: (p) => <>{METHODS[p.method]}{p.reference && <span className="block text-xs text-muted">{p.reference}</span>}</> },
                  { key: 'by', header: 'Recorded by', keep: true, cell: (p) => p.recordedBy },
                  { key: 'amount', header: 'Amount', align: 'right', cell: (p) => <span className={`tabular-nums ${p.reversedAt ? 'text-muted line-through' : 'font-medium'}`}>{cash(p.amount)}</span> },
                  ...(may.forgive ? [{ key: 'do', header: '', align: 'right' as const, cell: (p: HirePaid) => !p.reversedAt && <Button size="sm" variant="ghost" onClick={() => setDoing({ what: 'reverse', payment: p })}>Take back</Button> }] : []),
                ]}
                empty={<p className="p-5 text-sm text-muted">No payments yet.</p>}
              />
            </Panel>
          </>
        )}
      </RecordPage>
      {h && doing?.what === 'pay' && <PayHireDialog hire={h} today={h.today} onClose={close} onDone={done} />}
      {h && doing?.what === 'end' && <EndHireDialog hire={h} onClose={close} onDone={done} />}
      {h && doing?.what === 'change' && <ChangeHireDialog hire={h} onClose={close} onDone={done} />}
      {h && doing?.what === 'letOff' && <WhyDialog hire={h} letOff={doing.day} onClose={close} onDone={done} />}
      {h && doing?.what === 'reverse' && <WhyDialog hire={h} reverse={doing.payment} onClose={close} onDone={done} />}
    </>
  );
}
