/** Strong counting: which steps two people count, how they are chosen, who settles a difference, and whether each branch has enough people for it. */
'use client';
import { Check, CircleAlert, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge, Button, Confirm, Notice, Panel, Select, Skeleton, Switch, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { CountingRules, Organisation } from './types';

type Step = 'checkProduction' | 'checkTransferDispatch' | 'checkTransferReceive' | 'checkShipmentLoading';
const STEPS: { key: Step; module: string; label: string; help: string }[] = [
  { key: 'checkProduction', module: 'production', label: 'Recording production', help: 'Finished goods go into stock once two people count the same.' },
  { key: 'checkTransferDispatch', module: 'transfers', label: 'Transfers leaving', help: 'Goods leave a warehouse once two people count the same.' },
  { key: 'checkTransferReceive', module: 'transfers', label: 'Transfers arriving', help: 'Goods go into stock at the other end once two people count the same.' },
  { key: 'checkShipmentLoading', module: 'shipments', label: 'Loading shipments', help: 'A shipment is dispatched once two people count the same load.' },
];
const WAITS = [15, 30, 60, 120, 240];
const waitWords = (m: number) => (m < 60 ? `${m} minutes` : m === 60 ? '1 hour' : `${m / 60} hours`);

interface Ready { id: string; name: string; counters: string[]; checkers: string[]; deciders: string[]; problem: string | null }

export function HandoverChecks({ org, onSaved, readOnly }: { org: Organisation; onSaved: (org: Organisation) => void; readOnly: boolean }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [asking, setAsking] = useState<'on' | 'off' | null>(null);
  const [ready, setReady] = useState<Ready[]>();
  const rules = org.settings;
  const steps = STEPS.filter((c) => s.moduleOn(c.module));
  const onSteps = steps.filter((c) => rules[c.key]);
  const any = onSteps.length > 0;
  const full = steps.length > 0 && onSteps.length === steps.length && rules.countStagesApart && rules.pickChecker && rules.supervisorAfter > 0;

  useEffect(() => {
    if (!readOnly) api<{ branches: Ready[] }>('/handovers/readiness').then((r) => setReady(r.branches), () => setReady([]));
  }, [readOnly, rules]);

  const save = (change: Partial<CountingRules>, said: string) =>
    run(async () => {
      const next = await api<Organisation>('/settings/organisation', { method: 'PATCH', body: { settings: change } });
      onSaved({ ...org, settings: { ...org.settings, ...next.settings } });
      await s.reloadBranding();
      setAsking(null);
      toast(said);
    });
  const steppedTo = (on: boolean) => Object.fromEntries(steps.map((c) => [c.key, on])) as Partial<CountingRules>;
  const short = ready?.filter((b) => b.problem) ?? [];

  if (!steps.length) return <Notice tone="info">Counting by two people is for production, transfers and shipments. None of them is in your plan yet.</Notice>;
  return (
    <div className="space-y-5">
      {error && !asking && <Notice>{error}</Notice>}
      <Panel>
        <div className="flex flex-wrap items-center gap-4">
          <span className={`grid size-12 shrink-0 place-items-center rounded-ctl ${full ? 'bg-ok/12 text-ok' : any ? 'bg-warn/12 text-warn' : 'bg-surface-2 text-muted'}`}><ShieldCheck className="size-6" /></span>
          <div className="min-w-0 flex-1 basis-60">
            <h2 className="flex flex-wrap items-center gap-2 font-semibold text-fg">Strong counting <Badge tone={full ? 'ok' : any ? 'warn' : 'neutral'}>{full ? 'On' : any ? 'Partly on' : 'Off'}</Badge></h2>
            <p className="mt-1 text-sm text-muted">Two people count the goods without seeing each other&apos;s figure. Nothing moves until they agree.</p>
          </div>
          {!readOnly && (full ? <Button variant="ghost" onClick={() => setAsking('off')}>Switch off</Button> : <Button onClick={() => setAsking('on')}>Switch it all on</Button>)}
        </div>
      </Panel>

      <Panel title="Which steps two people count">
        <div className="space-y-5">
          {steps.map((c) => <Switch key={c.key} label={c.label} help={c.help} checked={rules[c.key]} disabled={readOnly || busy} onChange={(on) => save({ [c.key]: on }, on ? `${c.label} now needs two counts.` : `${c.label} no longer needs two counts.`)} />)}
        </div>
      </Panel>

      <Panel title="How they count">
        <div className="space-y-5">
          <Switch label="One person, one stage" help="Whoever counts goods when they are made or arrive can't count the same goods again when they leave. A driver never counts their own load. Followed by batch, or by transfer for goods without one." checked={rules.countStagesApart} disabled={readOnly || busy} onChange={(on) => save({ countStagesApart: on }, on ? 'Nobody counts the same goods at two stages now.' : 'One person may count at several stages now.')} />
          <Switch label="Atlas picks who checks" help="By chance, from the people who are in and may check there. The first person isn't told who it is, so two people can't arrange a figure." checked={rules.pickChecker} disabled={readOnly || busy} onChange={(on) => save({ pickChecker: on }, on ? 'Atlas picks who checks now.' : 'Anyone who may check can do it now.')} />
          <div className="grid gap-4 sm:grid-cols-2">
            {rules.pickChecker && (
              <Select label="If they don't come, pick somebody else after" value={rules.repickMinutes} disabled={readOnly || busy} onChange={(e) => save({ repickMinutes: Number(e.target.value) }, 'Saved.')}>
                {[...new Set([...WAITS, rules.repickMinutes])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{waitWords(m)}</option>)}
              </Select>
            )}
            <Select label="When the two counts differ" value={rules.supervisorAfter} disabled={readOnly || busy} onChange={(e) => save({ supervisorAfter: Number(e.target.value) }, 'Saved.')} help={rules.supervisorAfter > 0 ? "The supervisor's count decides, and the owners are told every figure." : 'Nobody else looks at it.'}>
              <option value={0}>Both count again until they agree</option>
              <option value={2}>Both count again once, then a supervisor</option>
              <option value={1}>A supervisor counts straight away</option>
            </Select>
          </div>
        </div>
      </Panel>

      {!readOnly && (
        <Panel title="Are there enough people?">
          <p className="mb-4 text-sm text-muted">Who may count comes from their role: Start handovers, Check handovers and Settle counts that differ.{s.can('roles.view') && <> <TextLink href="/roles">Open roles</TextLink></>}</p>
          {!ready ? <Skeleton className="h-24 w-full" /> : (
            <ul className="divide-y divide-line">
              {ready.map((b) => (
                <li key={b.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                  {b.problem ? <CircleAlert className="mt-0.5 size-4 shrink-0 text-warn" /> : <Check className="mt-0.5 size-4 shrink-0 text-ok" />}
                  <div className="min-w-0 text-sm">
                    <p className="font-medium text-fg">{b.name}</p>
                    {b.problem && <p className="text-warn">{b.problem}</p>}
                    <p className="text-muted">Can count: {b.counters.join(', ') || 'nobody'}</p>
                    {rules.supervisorAfter > 0 && <p className="text-muted">Can settle: {b.deciders.join(', ') || 'nobody'}</p>}
                  </div>
                </li>
              ))}
              {!ready.length && <li className="text-sm text-muted">No branch with a warehouse yet.</li>}
            </ul>
          )}
        </Panel>
      )}

      <Confirm open={asking === 'on'} onClose={() => setAsking(null)} busy={busy} title="Switch on strong counting?" confirmLabel="Switch it on" onConfirm={() => save({ ...steppedTo(true), countStagesApart: true, pickChecker: true, supervisorAfter: rules.supervisorAfter || 2 }, 'Strong counting is on.')}>
        <div className="space-y-3">
          {error && <Notice>{error}</Notice>}
          <ul className="list-disc space-y-1 pl-5">
            <li>Two people count at each of these: {steps.map((c) => c.label.toLowerCase()).join(', ')}.</li>
            <li>Nobody counts the same goods at two stages.</li>
            <li>Atlas picks who checks, by chance.</li>
            <li>A supervisor settles counts that stay different, and the owners are told.</li>
          </ul>
          {(ready?.length ?? 0) > 0 && !ready!.every((b) => b.counters.length >= 4) && <Notice tone="warn" title="Some branches are short of people">{ready!.filter((b) => b.counters.length < 4).map((b) => `${b.name} has ${b.counters.length}`).join(', ')}. It takes 4 where goods both arrive and leave: two to count them in, two to count them out. Without them, work there can stop.</Notice>}
        </div>
      </Confirm>
      <Confirm open={asking === 'off'} onClose={() => setAsking(null)} busy={busy} danger title="Switch off strong counting?" confirmLabel="Switch it off" onConfirm={() => save({ ...steppedTo(false), countStagesApart: false, pickChecker: false, supervisorAfter: 0 }, 'Strong counting is off.')}>
        {error && <Notice>{error}</Notice>}
        One person can then move goods alone. The other owners of the business are told that you switched it off.
      </Confirm>
      {short.length > 0 && any && <Notice tone="warn" title="Work can stop here">{short.map((b) => b.name).join(', ')}: see above who is missing.</Notice>}
    </div>
  );
}
