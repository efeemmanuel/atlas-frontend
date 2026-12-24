/** My space: your leave, your work, who you report to, and the people under you. For everyone, whatever their role. */
'use client';
import { CalendarClock, CalendarDays, Check, CircleCheckBig, DoorClosed, ListChecks, Users } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Badge, Button, DataTable, EmptyState, Fact, Facts, Notice, PageHeader, Panel, Skeleton, StatCard, StatStrip, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, words } from '@/lib/format';
import { BackDialog } from './away-button';
import { AwayBadge, Balances, days, LeaveBadge, Reports, span, Who } from './bits';
import { LeaveForm } from './leave-form';
import { OutForm } from './out-form';
import { Mine, MyTask } from './types';
import { staffChanged, useStaffChanges, useWorkplace } from './workplace';

export function MySpace() {
  const w = useWorkplace();
  const toast = useToast();
  const mine = useGet<Mine>(`${w.api}/me`);
  useStaffChanges(mine.reload);
  const [open, setOpen] = useState<'out' | 'leave' | 'back' | null>(null);
  const [busy, setBusy] = useState('');
  // The last answer stays on screen while a new one loads.
  const [kept, setKept] = useState<Mine>();
  if (mine.data && mine.data !== kept) setKept(mine.data);
  const d = mine.data ?? kept;
  const done = async (t: MyTask) => {
    setBusy(t.id);
    try {
      await api(`/tasks/${t.id}`, { method: 'PATCH', body: { status: 'done' } });
      toast(`${t.number} done.`);
      mine.reload();
    } catch (e) {
      toast((e as Error).message, 'bad');
    }
    setBusy('');
  };
  const dropOut = async (id: string) => {
    try {
      await api(`${w.api}/out/${id}`, { method: 'DELETE' });
      toast('Called off.');
      staffChanged();
    } catch (e) {
      toast((e as Error).message, 'bad');
    }
  };
  const main = d?.balances.find((b) => b.allowance !== null);
  const out = d?.now.out;

  return (
    <div>
      <PageHeader
        title="My space"
        subtitle={d ? [d.me.jobTitle, d.me.department, d.me.manager && `reports to ${d.me.manager}`].filter(Boolean).join(' · ') || 'Your leave, your work and your people' : 'Your leave, your work and your people'}
        actions={<>{out ? <Button variant="secondary" onClick={() => setOpen('back')}>I&apos;m back</Button> : <Button variant="secondary" icon={<DoorClosed className="h-4 w-4" />} onClick={() => setOpen('out')}>Out of office</Button>}<Button icon={<CalendarDays className="h-4 w-4" />} onClick={() => setOpen('leave')}>Ask for leave</Button></>}
      />
      {mine.error && <div className="mb-4"><Notice>{mine.error}</Notice></div>}
      {!d && !mine.error && <Panel><div className="space-y-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div></Panel>}
      {d && (
        <>
          {out && <div className="mb-4"><Notice tone="warn" title={out.onLeave ? 'You are on leave' : 'You are out of office'}>{out.endsOn ? `Until ${day(out.endsOn)}.` : 'Until you say you are back.'}{out.relief ? ` ${out.relief.name} takes over.` : ''}</Notice></div>}
          {d.now.covering.length > 0 && <div className="mb-4"><Notice tone="info" title="You take over for">{d.now.covering.map((c) => `${c.name}${c.endsOn ? ` until ${day(c.endsOn)}` : ''}`).join(', ')}</Notice></div>}
          <StatStrip>
            <StatCard label={main ? `${main.name} left` : 'Leave'} value={main ? Math.max(0, main.left ?? 0) : '—'} hint={main ? `of ${days(main.allowance!)} this year` : 'No kinds of leave yet'} icon={<CalendarDays />} />
            <StatCard label="Waiting for you" value={d.toDecide.length} hint="Leave to decide about" icon={<CircleCheckBig />} tone={d.toDecide.length ? 'warn' : undefined} />
            {!w.atlas && <StatCard label="My tasks" value={d.tasks.length} hint="Not finished yet" icon={<ListChecks />} />}
            <StatCard label="My staff" value={d.under} hint={d.under > d.reports.length ? `${d.reports.length} directly under you` : 'People under you'} icon={<Users />} />
          </StatStrip>
          <div className="grid items-start gap-5 lg:grid-cols-3">
            <div className="min-w-0 space-y-5 lg:col-span-2">
              {d.toDecide.length > 0 && (
                <Panel title="Waiting for your decision" pad={false}>
                  <DataTable rows={d.toDecide} rowKey={(r) => r.id} rowHref={(r) => `${w.home}/leave/requests/${r.id}`} columns={[
                    { key: 'who', header: 'Who', cell: (r) => <Who name={r.name} note={r.jobTitle ?? r.department} /> },
                    { key: 'type', header: 'Leave', cell: (r) => r.type },
                    { key: 'when', header: 'When', cell: (r) => <>{span(r.startsOn, r.endsOn)}<span className="block text-xs text-muted">{days(r.days)}</span></> },
                  ]} />
                </Panel>
              )}
              {!w.atlas && (
                <Panel title="My tasks" pad={!d.tasks.length}>
                  {!d.tasks.length ? <p className="text-sm text-muted">Nothing to do. Tasks people give you show here.</p> : (
                    <ul className="divide-y divide-line border-t border-line">
                      {d.tasks.map((t) => (
                        <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                          <span className="min-w-0">
                            <span className="block font-medium text-fg">{t.title}</span>
                            <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                              {t.number}
                              {t.dueDate && <span className={t.dueDate < d.today ? 'font-medium text-bad' : ''}>due {day(t.dueDate)}</span>}
                              {t.passedFrom && <span className="text-info">from {t.passedFrom}, who is away</span>}
                              {['high', 'urgent'].includes(t.priority) && <Badge tone={t.priority === 'urgent' ? 'bad' : 'warn'}>{words(t.priority)}</Badge>}
                            </span>
                          </span>
                          <Button size="sm" variant="secondary" icon={<Check className="h-4 w-4" />} busy={busy === t.id} onClick={() => done(t)} aria-label={`Mark ${t.title} as done`}>Done</Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
              )}
              <Panel title="My leave" pad={false}>
                <DataTable
                  rows={d.leave} rowKey={(r) => r.id} rowHref={(r) => `${w.home}/leave/requests/${r.id}`}
                  columns={[
                    { key: 'type', header: 'Leave', cell: (r) => <><span className="font-medium">{r.type}</span><span className="block text-xs text-muted">{r.number}</span></> },
                    { key: 'when', header: 'When', cell: (r) => span(r.startsOn, r.endsOn) },
                    { key: 'days', header: 'Working days', align: 'right', cell: (r) => r.days },
                    { key: 'relief', header: 'Takes over', cell: (r) => r.relief ?? '—' },
                    { key: 'status', header: 'Status', cell: (r) => <LeaveBadge status={r.status} /> },
                  ]}
                  empty={<EmptyState title="No leave yet">Ask for leave, and your line manager gets an email and a notification.</EmptyState>}
                />
              </Panel>
            </div>
            <div className="min-w-0 space-y-5">
              <Panel title="Leave this year"><Balances items={d.balances} /></Panel>
              {d.reports.length > 0 && <Panel title="My staff"><Reports items={d.reports} /></Panel>}
              {d.coming.length > 0 && (
                <Panel title="Coming up">
                  <ul className="space-y-3 text-sm">
                    {d.coming.map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-3">
                        <span className="flex items-center gap-2 text-fg"><CalendarClock aria-hidden className="h-4 w-4 text-muted" />{c.leaveId ? 'Leave' : 'Out of office'}, {span(c.startsOn, c.endsOn)}</span>
                        {c.leaveId ? <Link className="text-xs font-medium text-fg underline underline-offset-4" href={`${w.home}/leave/requests/${c.leaveId}`}>Open</Link> : <Button size="sm" variant="ghost" onClick={() => dropOut(c.id)}>Call off</Button>}
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
              <Panel title="My place">
                <Facts>
                  <Fact label="Job">{d.me.jobTitle}</Fact>
                  <Fact label="Department">{d.me.department}</Fact>
                  <Fact label="Teams">{d.me.teams.map((t) => t.name).join(', ')}</Fact>
                  <Fact label="Line manager">{d.me.manager ?? 'None yet'}</Fact>
                  <Fact label="Staff number">{d.me.staffNumber}</Fact>
                  <Fact label="Started">{d.me.startedOn && day(d.me.startedOn)}</Fact>
                </Facts>
              </Panel>
              {d.awayNear.length > 0 && <Panel title="Away today in my department"><ul className="space-y-3">{d.awayNear.map((p) => <li key={p.id} className="flex items-center justify-between gap-3"><Who name={p.name} /><AwayBadge away={p.away} /></li>)}</ul></Panel>}
            </div>
          </div>
        </>
      )}
      {open === 'out' && <OutForm onClose={() => setOpen(null)} />}
      {open === 'leave' && <LeaveForm onClose={() => setOpen(null)} />}
      {open === 'back' && out && <BackDialog out={out} onClose={() => setOpen(null)} />}
    </div>
  );
}
