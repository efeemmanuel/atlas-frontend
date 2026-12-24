/** One leave request: from asking to coming back, and the decision about it. */
'use client';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Button, Confirm, Fact, Facts, FormDialog, Notice, Panel, RecordPage, Steps, Textarea, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { AlsoAway, Balances, days, LeaveBadge, span } from './bits';
import { Leave } from './types';
import { staffChanged, useWorkplace } from './workplace';

export function LeaveDetail({ id }: { id: string }) {
  const w = useWorkplace();
  const toast = useToast();
  const got = useGet<Leave>(`${w.api}/leave/${id}`);
  const x = got.data;
  const [open, setOpen] = useState<'no' | 'cancel' | null>(null);
  const [note, setNote] = useState('');
  const { busy, error, setError, run } = useSave();
  const act = (path: string, body: object | undefined, said: string) =>
    run(async () => {
      got.set(await api<Leave>(`${w.api}/leave/${id}/${path}`, { method: 'POST', body }));
      toast(said);
      setOpen(null);
      staffChanged();
    });
  const early = x?.now === 'away';
  const refused = x?.status === 'declined' || x?.status === 'cancelled';
  const steps = [
    { label: 'Asked', at: x && when(x.askedAt, w.timezone) },
    { label: x?.status === 'declined' ? 'Not approved' : x?.status === 'cancelled' ? 'Called off' : 'Approved', at: x?.decidedAt ? when(x.decidedAt, w.timezone) : undefined },
    { label: 'Away', at: x && day(x.startsOn) },
    { label: 'Back', at: x && day(x.backOn) },
  ];
  const at = !x || x.status === 'waiting' || refused ? 1 : x.now === 'coming' ? 2 : x.now === 'away' ? 2 : 3;
  return (
    <>
      <RecordPage
        back={w.can('leave.view') ? { href: `${w.home}/leave`, label: 'Leave' } : { href: `${w.home}/my-space`, label: 'My space' }}
        title={x ? `${x.person.name}: ${x.type.toLowerCase()}` : 'Leave'}
        subtitle={x && `${span(x.startsOn, x.endsOn)}, ${days(x.days)}`}
        badge={x && <LeaveBadge status={x.status} />}
        error={got.error}
        loading={!x}
        steps={x && <Steps label="How far this leave is" items={steps} current={at} finished={x.now === 'over'} failed={refused} />}
        actions={x && (
          <>
            {x.canCancel && <Button variant="ghost" onClick={() => { setError(''); setOpen('cancel'); }}>{early ? "I'm back early" : 'Call it off'}</Button>}
            {x.canDecide && <Button variant="secondary" onClick={() => { setError(''); setOpen('no'); }}>Don&apos;t approve</Button>}
            {x.canDecide && <Button icon={<Check className="h-4 w-4" />} busy={busy && !open} onClick={() => act('decide', { approve: true }, 'Approved. They have been told.')}>Approve</Button>}
          </>
        )}
        side={x?.balance && <Panel title={x.mine ? 'What you have left' : 'What they have left'}><Balances items={[x.balance]} /></Panel>}
      >
        {error && !open && <Notice>{error}</Notice>}
        {x && (
          <>
            {x.status === 'waiting' && !x.canDecide && <Notice tone="info">{x.waitingFor.length ? `Waiting for ${x.waitingFor.join(' or ')}.` : 'Waiting for somebody who may approve leave.'}</Notice>}
            {x.canDecide && <AlsoAway items={x.others} title="Also away then in their department" />}
            {x.decisionNote && <Notice tone={x.status === 'declined' ? 'bad' : 'info'} title={x.status === 'declined' ? 'Why it was not approved' : undefined}>{x.decisionNote}</Notice>}
            <Panel title="Details">
              <Facts>
                <Fact label="Who">{x.mine || !(w.can('staff.view') || w.can('leave.view') || x.canDecide) ? x.person.name : <TextLink href={`${w.home}/staff/people/${x.person.id}`}>{x.person.name}</TextLink>}</Fact>
                <Fact label="Kind of leave">{x.type}{x.paid ? '' : ' (unpaid)'}</Fact>
                <Fact label="First day">{day(x.startsOn)}</Fact>
                <Fact label="Last day">{day(x.endsOn)}{x.firstEndsOn ? ` (was ${day(x.firstEndsOn)})` : ''}</Fact>
                <Fact label="Working days">{x.days}</Fact>
                <Fact label="Back on">{day(x.backOn)}</Fact>
                <Fact label="Takes over">{x.relief ? x.relief.name : 'Nobody'}</Fact>
                {!w.atlas && x.relief && <Fact label="Open tasks">{x.passWork ? 'Go to them meanwhile' : 'Stay where they are'}</Fact>}
                <Fact label="Decided by">{x.decidedBy?.name}</Fact>
                <Fact label="Number">{x.number}</Fact>
              </Facts>
            </Panel>
            {(x.reason || x.reasonHidden) && <Panel title="Reason"><p className="whitespace-pre-wrap text-sm text-fg">{x.reason ?? <span className="text-muted">Only those who decide can read it.</span>}</p></Panel>}
          </>
        )}
      </RecordPage>
      {open === 'no' && (
        <FormDialog title="Don't approve this leave?" onClose={() => setOpen(null)} onSubmit={() => act('decide', { approve: false, note }, 'They have been told.')} submitLabel="Don't approve" danger busy={busy} error={error}>
          <Textarea label="Why?" required rows={3} maxLength={500} help="They read this" value={note} onChange={(e) => setNote(e.target.value)} />
        </FormDialog>
      )}
      <Confirm open={open === 'cancel'} onClose={() => setOpen(null)} onConfirm={() => act('cancel', undefined, early ? 'Welcome back.' : 'Called off.')} title={early ? 'Back early?' : 'Call off this leave?'} confirmLabel={early ? "I'm back" : 'Call it off'} danger={!early} busy={busy}>
        <p>{early ? 'Your leave ends today, and the days you have not used go back to you.' : 'The days go back to you, and whoever was told about it hears that it is off.'}</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </>
  );
}
