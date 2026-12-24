/** One plan: its steps with their buttons, planned next to what really happened, the records it is about, and its history. */
'use client';
import { Check, Copy, ExternalLink, Link2, MessageCircle, MoreHorizontal, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { useLive } from '@/components/command/data';
import { useGet } from '@/components/platform/types';
import { Badge, Button, Confirm, Dialog, Fact, Facts, FormDialog, Input, Menu, MenuItem, Meter, Notice, Option, Panel, RecordPage, SearchSelect, Select, Steps, Textarea, TextLink, Timeline, Track, TrackItem, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, num, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { ExportButton } from '@/components/exports/export-button';
import { FlowPanel, JoinDialog, JoinedPanel, MissingPanel, OrdersPanel, StepSheets } from './goods-parts';
import { NextAction, useNextAction } from './next-action';
import { NeedsList } from './needs';
import { PlanForm, recordsUrl, toRecord, useLinkTypes, useRecordTypes } from './plan-form';
import { STATUS } from './plan-parts';
import { WatchPanel } from './watch-panel';
import { Goods, Plan, PlanStep, minutesBetween, MOMENT_TEXT, Needs, RECORDS, RecordType, span } from './types';

type Action = 'done' | 'check' | 'send_back' | 'skip' | 'reopen' | 'problem' | 'solved' | 'note';
/** How each action asks: its title and button, whether it needs a note, and what is said afterwards. */
const ASK: Record<Action, { title: string; button: string; note?: 'must' | 'may'; label?: string; said: string; danger?: boolean }> = {
  done: { title: 'Mark as done', button: 'Mark as done', note: 'may', said: 'Done.' },
  check: { title: 'Is this step really done?', button: 'Yes, it is done', note: 'may', said: 'Checked.' },
  send_back: { title: 'Send back', button: 'Send back', note: 'must', label: 'What is still missing', said: 'Sent back.' },
  skip: { title: 'Skip', button: 'Skip step', note: 'must', label: 'Why', said: 'Skipped.' },
  reopen: { title: 'Open again', button: 'Open again', note: 'must', label: 'Why', said: 'Opened again.' },
  problem: { title: 'Report a problem', button: 'Report problem', note: 'must', label: 'What is wrong', said: 'Reported. The people who approve can see it.', danger: true },
  solved: { title: 'Problem solved', button: 'Solved', note: 'may', label: 'How it was solved', said: 'Good. The problem is closed.' },
  note: { title: 'Add a note', button: 'Add note', note: 'must', said: 'Note added.' },
};
const HISTORY: Record<string, [label: string, status: string]> = {
  planned: ['Written', 'info'], changed: ['Changed', 'info'], started: ['Opened', 'active'], done: ['Done', 'done'], checked: ['Checked', 'done'], sent_back: ['Sent back', 'late'], skipped: ['Skipped', 'skipped'], reopened: ['Opened again', 'late'], note: ['Note', 'info'], problem: ['Problem', 'failed'], solved: ['Problem solved', 'done'],
  counted: ['Counted', 'active'], recount: ['Sent back to count again', 'late'], approved: ['Count approved', 'done'], asked: ['Asked for', 'info'], dropped: ['Count dropped', 'draft'], joined: ['Joined', 'info'], closed: ['Closed', 'done'], paid: ['Paid for what is missing', 'done'], unpaid: ['Not paid after all', 'late'],
  linked: ['Linked', 'info'], unlinked: ['Link removed', 'draft'], finished: ['Finished', 'done'], cancelled: ['Cancelled', 'failed'], shared: ['Shared with the customer', 'info'], unshared: ['No longer shared', 'draft'],
};

export function PlanDetail({ id }: { id: string }) {
  const s = useSession();
  const toast = useToast();
  const [saved, setSaved] = useState<{ plan: Plan; after: number }>();
  const live = useLive<Plan>(`/process-runs/${id}`, 20);
  // What an action answered is newer than the last look, until the next look.
  const j = saved && saved.after === live.at ? saved.plan : live.data;
  const { busy, error, setError, run } = useSave();
  const [asking, setAsking] = useState<{ step: PlanStep; action: Action } | null>(null);
  const [box, setBox] = useState<'link' | 'cancel' | 'share' | 'unshare' | 'join' | 'open' | 'close' | null>(null);
  const [unlinking, setUnlinking] = useState<Plan['links'][number] | null>(null);
  const [note, setNote] = useState('');
  const zone = s.branding.timezone;

  const canAt = (p: string) => !!j && s.canAt(p, j.branchId);
  const running = j?.status === 'running';
  const c = j?.counting ?? null;
  const opened = j?.history.find((h) => h.kind === 'started');
  const going = running || j?.status === 'planned';
  const next = useNextAction(j);
  const [editing, setEditing] = useState(false);
  const canUpdate = running && canAt('processes.update');
  const canApprove = running && canAt('processes.approve');
  const canStart = canAt('processes.start');
  const close = () => { setAsking(null); setBox(null); setUnlinking(null); };
  const ask = (step: PlanStep, action: Action) => { setError(''); setNote(''); setAsking({ step, action }); };
  const show = (what: typeof box) => { setError(''); setNote(''); setBox(what); };
  const send = (path: string, said: string, body?: object, method = 'POST', keep = false) => run(async () => {
    const plan = await api<Plan>(`/process-runs/${id}${path}`, { method, ...(body && { body }) });
    setSaved({ plan, after: live.at! });
    if (!keep) close();
    toast(said);
  });
  const act = (step: PlanStep, action: Action) => send(`/steps/${step.id}`, ASK[action].said, { action, note });
  /** The one-tap "done": no note needed. */
  const done = (step: PlanStep) => { setNote(''); setError(''); void send(`/steps/${step.id}`, step.needsCheck ? 'Done. Now somebody else checks it.' : 'Done.', { action: 'done' }); };

  /** No move wanted: the step is passed by, with its reason written for them. */
  const stay = (step: PlanStep) => { setNote(''); setError(''); void send(`/steps/${step.id}`, 'Skipped. The goods stay where they are.', { action: 'skip', note: 'The goods stay where they are' }); };

  if (j && editing) return <PlanForm plan={j} onClose={() => setEditing(false)} onSaved={(plan) => { setSaved({ plan, after: live.at! }); setEditing(false); }} />;

  const finished = j?.steps.filter((x) => x.status === 'done' || x.status === 'skipped').length ?? 0;
  const at = j ? j.steps.findIndex((x) => x.status !== 'done' && x.status !== 'skipped') : 0;
  const problem = !!j?.steps.some((x) => x.problem);
  return (
    <>
      <RecordPage
        back={{ href: '/plans', label: 'Processes' }}
        title={j?.title ?? 'Process'}
        subtitle={j && `${j.number} · ${j.process.name} · ${finished} of ${j.steps.length} steps finished`}
        badge={j && <><Badge status={j.status}>{STATUS[j.status]}</Badge>{problem && <Badge status="problem">Problem</Badge>}{j.steps.some((x) => x.late && (x.status === 'active' || x.status === 'checking')) && <Badge status="late">Late</Badge>}{j.shareUrl && <Badge tone="info">Shared</Badge>}</>}
        error={live.error}
        loading={!j}
        actions={j && (
          <>
            {canStart && going && (!c || c.you.cancel || c.you.join || j.shareUrl) && (
              <Menu trigger={() => <Button variant="secondary" icon={<MoreHorizontal className="h-4 w-4" />}>More</Button>}>
                {j.shareUrl && <MenuItem onClick={() => show('unshare')}>Stop sharing</MenuItem>}
                {c?.you.join && <MenuItem onClick={() => show('join')}>Join goods left over</MenuItem>}
                {(!c || c.you.cancel) && <MenuItem danger onClick={() => show('cancel')}>Cancel process</MenuItem>}
              </Menu>
            )}
            {c && !going && <ExportButton list="process-counts" filters={{ q: j.number }} />}
            {canStart && j.status !== 'cancelled' && j.status !== 'planned' && j.steps.some((x) => x.shared) && <Button variant="secondary" icon={<Link2 className="h-4 w-4" />} busy={busy && !asking && !box} onClick={() => (j.shareUrl ? show('share') : run(async () => { setSaved({ plan: await api<Plan>(`/process-runs/${id}/share`, { method: 'POST' }), after: live.at! }); setBox('share'); }))}>Share with customer</Button>}
            {canStart && going && !c?.hidesPlanned && <Button variant="secondary" onClick={() => setEditing(true)}>Change</Button>}
            {c?.you.open && <Button onClick={() => show('open')}>Open process</Button>}
            {c?.you.close && <Button onClick={() => show('close')}>Close process</Button>}
            {!c && canStart && j.status === 'planned' && <Button busy={busy && !asking && !box && !unlinking} onClick={() => send('/begin', `${j.number} started.`)}>Start now</Button>}
          </>
        )}
        steps={j && j.status !== 'cancelled' && (
          <>
            <div className={j.steps.length <= 6 ? 'sm:hidden' : ''}><Meter label="Steps finished" value={finished} of={j.steps.length} text={`${finished} of ${j.steps.length}`} /></div>
            {j.steps.length <= 6 && <div className="max-sm:hidden"><Steps label="Progress" current={at < 0 ? j.steps.length - 1 : at} finished={at < 0} failed={!!j.steps[at]?.problem} items={j.steps.map((x) => ({ label: x.name }))} /></div>}
          </>
        )}
        side={j && (
          <>
            {c && <JoinedPanel counting={c} />}
            <Linked plan={j} canChange={going && canAt('processes.update')} onAdd={() => show('link')} onRemove={(l) => { setError(''); setUnlinking(l); }} />
            <Panel title="History">
              <Timeline items={j.history.map((h) => {
                const [label, status] = HISTORY[h.kind] ?? [h.kind, 'draft'];
                return { id: h.id, status, label: h.about ? `${h.about}: ${label.toLowerCase()}` : label, at: `${when(h.at, zone)} · ${h.by ?? 'By itself'}`, note: h.note };
              })} />
            </Panel>
          </>
        )}
      >
        {j && (
          <>
            {error && !asking && !box && !unlinking && <Notice>{error}</Notice>}
            {j.status === 'planned' && j.startsOn && <Notice tone="info">{!c ? `This starts by itself on ${day(j.startsOn)}.` : c.you.open ? 'A draft. Look at the goods, the warehouse and the steps, then open it.' : c.you.ownDraft ? 'A draft. Somebody else has to look at it and open it.' : 'A draft. Somebody who may open processes has to open it first.'}</Notice>}
            {running && c && at < 0 && <Notice tone="ok" title="Every step is finished">{c.you.close ? 'Look at what is missing and what is left, then close it.' : 'It can be closed now.'}</Notice>}
            {j.status === 'cancelled' && <Notice tone="neutral" title="Cancelled">{j.history.findLast((h) => h.kind === 'cancelled')?.note}</Notice>}
            {j.status !== 'planned' && j.status !== 'cancelled' && <WatchPanel key={`${j.id}${finished}${c?.sheets.map((x) => x.status)}`} id={j.id} />}
            <Panel title="Steps">
              <Track label="Steps" items={j.steps.map((x) => trackItem(x, j, { zone, next: next(x), canUpdate, canApprove, busy, done, stay, ask }))} />
            </Panel>
            {c && <FlowPanel counting={c} />}
            {c && <OrdersPanel plan={j} busy={busy && !asking && !box} onRest={(orderId) => send('/rest', 'Ready to be counted.', { orderId })} />}
            {c && <MissingPanel plan={j} busy={busy && !asking && !box} onPaid={(x, paid) => send(`/counts/${x.id}/paid`, paid ? 'Marked as paid.' : 'Marked as not paid.', { paid })} />}
            {going && !c && <StillNeeds key={`${j.id}${finished}${j.goods.map((g) => `${g.planned}${g.made}${g.left}`)}`} id={j.id} />}
            {!c && <PlannedPanel plan={j} />}
            {c && j.status === 'planned' && <DraftGoods plan={j} />}
            <Panel title="Details">
              <Facts>
                <Fact label="Template"><TextLink href={`/processes/${j.process.id}`}>{j.process.name}</TextLink>, version {j.process.version}</Fact>
                <Fact label="Branch">{s.branches.length > 1 && s.branches.find((b) => b.id === j.branchId)?.name}</Fact>
                <Fact label="Starts on">{j.status === 'planned' && j.startsOn && day(j.startsOn)}</Fact>
                <Fact label="Finish by">{j.dueOn && day(j.dueOn)}</Fact>
                <Fact label={c ? 'Comes in at' : 'Store at'}>{j.location?.name}</Fact>
                <Fact label="Goods">{c && { bought: c.supplier ? `Bought from ${c.supplier.name}` : 'Bought', made: 'Made by us', stock: 'Already in the warehouse' }[c.comesFrom]}</Fact>
                <Fact label="Written by">{(c || j.status === 'planned') && j.startedBy}</Fact>
                <Fact label="Opened">{opened && [when(opened.at, zone), opened.by].filter(Boolean).join(' · ')}</Fact>
                <Fact label="Closed">{j.finishedAt && j.status === 'done' && [when(j.finishedAt, zone), c?.closedBy].filter(Boolean).join(' · ')}</Fact>
                <Fact label="Note">{j.note}</Fact>
              </Facts>
            </Panel>
          </>
        )}
      </RecordPage>

      {asking && (
        <FormDialog title={`${ASK[asking.action].title}: ${asking.step.name}`} submitLabel={ASK[asking.action].button} danger={ASK[asking.action].danger} onClose={close} onSubmit={() => act(asking.step, asking.action)} busy={busy} error={error}>
          {asking.action === 'done' && asking.step.doneWhen && <p className="text-sm text-muted">This step finishes by itself {MOMENT_TEXT[asking.step.doneWhen]}. If you finish it by hand, say why.</p>}
          {asking.action === 'check' && <p className="text-sm text-muted">{asking.step.doneBy ? `${asking.step.doneBy} said it is done.` : 'Atlas saw that it is done.'}</p>}
          <Textarea label={ASK[asking.action].label ?? 'Note'} rows={3} maxLength={500} required={ASK[asking.action].note === 'must' || (asking.action === 'done' && !!asking.step.doneWhen)} value={note} onChange={(e) => setNote(e.target.value)} />
        </FormDialog>
      )}
      {box === 'link' && <LinkDialog busy={busy} error={error} onClose={close} onLink={(recordType, recordId) => send('/links', 'Linked. Its steps now follow it.', { recordType, recordId })} />}
      {box === 'cancel' && (
        <FormDialog title="Cancel this process?" submitLabel="Cancel process" danger onClose={close} onSubmit={() => send('/cancel', 'Process cancelled.', { reason: note })} busy={busy} error={error}>
          <p className="text-sm text-muted">Its steps stop here. Linked records are not touched. This can&apos;t be undone.</p>
          <Textarea label="Why" required minLength={2} maxLength={500} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </FormDialog>
      )}
      {box === 'join' && <JoinDialog id={id} busy={busy} error={error} onClose={close} onJoin={(runId) => send('/join', 'Joined. Those goods leave first.', { runId })} />}
      <Confirm open={box === 'open'} onClose={close} onConfirm={() => send('/begin', `${j!.number} is open.`)} title="Open this process?" confirmLabel="Open process" busy={busy}>
        {j?.goods.length ? `${j.goods.map((g) => `${num(g.planned ?? 0)} ${g.unit} ${g.name}`).join(', ')} should come in at ${j.location?.name}. ` : ''}From now on the goods and the warehouse can&apos;t be changed, and the first count opens.
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
      {box === 'close' && (
        <FormDialog title="Close this process?" submitLabel="Close process" onClose={close} onSubmit={() => send('/close', 'Process closed.', { note: note.trim() || null })} busy={busy} error={error}>
          <p className="text-sm text-muted">Its steps can&apos;t be opened again. {c?.flow?.some((f) => f.left > 0) ? 'What is left can be joined to the next process.' : 'Nothing is left.'}</p>
          <Textarea label="Note (optional)" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </FormDialog>
      )}
      <Confirm open={box === 'unshare'} onClose={close} onConfirm={() => send('/share', 'No longer shared.', undefined, 'DELETE')} title="Stop sharing?" confirmLabel="Stop sharing" busy={busy}>
        The customer&apos;s link stops working. Sharing again makes a new link.
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
      <Confirm open={!!unlinking} onClose={close} onConfirm={() => send(`/links/${unlinking!.id}`, 'Link removed.', undefined, 'DELETE')} title={`Remove ${unlinking?.label}?`} confirmLabel="Remove link" busy={busy}>
        The steps stop following it. The record itself is not touched.
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
      {box === 'share' && j?.shareUrl && <ShareDialog url={j.shareUrl} business={s.branding.name} title={j.title} onClose={close} />}
    </>
  );
}

// ------------------------------------------------------------------ the steps

function trackItem(x: PlanStep, j: Plan, o: { zone: string; next: { label: string; href: string } | null; canUpdate: boolean; canApprove: boolean; busy: boolean; done: (s: PlanStep) => void; stay: (s: PlanStep) => void; ask: (s: PlanStep, a: Action) => void }): TrackItem {
  const over = x.status === 'done' || x.status === 'skipped';
  const live = j.status === 'running';
  const sheets = j.counting?.sheets.filter((k) => k.stepId === x.id) ?? [];
  const took = x.status === 'done' && x.startedAt && x.doneAt ? minutesBetween(x.startedAt, x.doneAt) : null;
  const menu: Action[] = [
    ...(o.canUpdate && x.status === 'active' && x.doneWhen ? ['done' as const] : []),
    ...(o.canUpdate ? ['note' as const] : []),
    ...(o.canUpdate && !over ? [x.problem ? ('solved' as const) : ('problem' as const)] : []),
    ...(o.canUpdate && (x.status === 'active' || x.status === 'waiting') ? ['skip' as const] : []),
    ...(o.canUpdate && over && !x.automatic ? ['reopen' as const] : []),
  ];
  const NAMES: Record<Action, string> = { done: 'Finish by hand', check: '', send_back: '', note: 'Add a note', problem: 'Report a problem', solved: 'Problem solved', skip: 'Skip this step', reopen: 'Open again' };
  return {
    id: x.id,
    title: x.name,
    state: x.problem ? 'bad' : x.status,
    children: (
      <>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-56 space-y-1 text-xs text-muted">
          {x.status === 'done' && x.doneAt && <p>{when(x.doneAt, o.zone)} · {x.automatic ? 'By itself' : (x.doneBy ?? 'Someone who left')}</p>}
          {x.status === 'skipped' && <p>Skipped by {x.doneBy ?? 'someone who left'}</p>}
          {x.status === 'checking' && <p className="text-warn">{x.doneBy ? `${x.doneBy} says it is done.` : 'It is done.'} {x.mayCheck ? 'A second person has to check it.' : 'Somebody else has to check it.'}</p>}
          {!over && x.help && <p className="text-sm">{x.help}</p>}
          {!over && x.status !== 'checking' && x.doneWhen && <p>Finishes by itself {MOMENT_TEXT[x.doneWhen]}.</p>}
          {took !== null && x.minutes ? <p>Planned {span(x.minutes)}, took <span className={took > x.minutes ? 'font-medium text-warn' : 'font-medium text-ok'}>{span(took)}</span></p> : !over && x.plannedAt && <p>Planned for {when(x.plannedAt, o.zone)}</p>}
          {x.late && <Badge status="late">{over ? 'Finished late' : 'Late'}</Badge>}
          {x.problem && <div className="pt-1"><Notice title="Problem">{x.problem}</Notice></div>}
        </div>
        {live && (
          <div className="flex flex-wrap items-center gap-2">
            {o.next && <NextAction {...o.next} />}
            {x.goods === 'move' && x.status === 'active' && o.canUpdate && <NextAction label="Move goods" href={`/plans/${j.id}/move`} secondary={sheets.some((k) => k.status !== 'approved')} />}
            {x.goods === 'move' && x.status === 'active' && o.canUpdate && !sheets.length && <Button size="sm" variant="secondary" busy={o.busy} onClick={() => o.stay(x)}>Goods stay here</Button>}
            {x.status === 'active' && !x.doneWhen && o.canUpdate && (!x.goods || ((x.goods === 'move' || x.goods === 'out') && sheets.length > 0 && !sheets.some((k) => k.status !== 'approved'))) && <Button size="sm" busy={o.busy} onClick={() => o.done(x)}>{x.goods === 'move' ? 'That was all' : x.goods === 'out' ? 'Everything is out' : 'Mark as done'}</Button>}
            {x.status === 'checking' && o.canApprove && x.mayCheck && <><Button size="sm" onClick={() => o.ask(x, 'check')}>Check</Button><Button size="sm" variant="secondary" onClick={() => o.ask(x, 'send_back')}>Send back</Button></>}
            {menu.length > 0 && (
              <Menu trigger={() => <Button size="icon" variant="ghost" aria-label={`More for ${x.name}`} icon={<MoreHorizontal className="h-4 w-4" />} />}>
                {menu.map((a) => <MenuItem key={a} danger={a === 'problem'} onClick={() => o.ask(x, a)}>{NAMES[a]}</MenuItem>)}
              </Menu>
            )}
          </div>
        )}
      </div>
        <StepSheets plan={j} step={x} />
      </>
    ),
  };
}

// --------------------------------------------------------------- still needed

/** Only what is ahead: goods that were made need no materials any more. */
function StillNeeds({ id }: { id: string }) {
  const { data } = useGet<{ needs: Needs | null }>(`/process-runs/${id}/needs`);
  const n = data?.needs;
  if (!n?.goods.length || (!n.materials?.length && !n.load && !n.money && !n.goods.some((g) => g.free !== null || g.hasRecipe === false))) return null;
  return <Panel title="Still needed"><div className="space-y-4"><NeedsList n={n} /></div></Panel>;
}

// ------------------------------------------------------- planned and what happened

/** Which figures this plan can have, from the records it follows and what has already moved. */
function measures(j: Plan): [key: 'made' | 'received' | 'left' | 'delivered', label: string][] {
  const follows = new Set(j.steps.map((x) => x.doneWhen));
  const any = (k: 'made' | 'received' | 'left' | 'delivered') => j.goods.some((g) => !!g[k]);
  const all: [keyof Pick<Goods, 'made' | 'received' | 'left' | 'delivered'>, string, boolean][] = [
    ['made', 'Made', follows.has('goods_made') || any('made')],
    ['received', 'Received', follows.has('goods_received') || follows.has('transfer_received') || any('received')],
    ['left', 'Sent', follows.has('goods_left') || follows.has('transfer_sent') || any('left')],
    ['delivered', 'Delivered', follows.has('goods_delivered') || any('delivered')],
  ];
  return all.filter(([, , on]) => on).map(([k, label]) => [k, label]);
}
/** What a draft says should come in. */
function DraftGoods({ plan: j }: { plan: Plan }) {
  if (!j.goods.length) return null;
  return (
    <Panel title="Goods that should come in">
      <ul className="divide-y divide-line text-sm">{j.goods.map((g) => <li key={g.productId ?? g.name} className="flex justify-between gap-3 py-2.5 first:pt-0 last:pb-0"><span className="font-medium text-fg">{g.name}</span><span className="tabular-nums text-muted">{g.planned === null ? 'Hidden until counted' : `${num(g.planned)} ${g.unit}`}</span></li>)}</ul>
    </Panel>
  );
}
function PlannedPanel({ plan: j }: { plan: Plan }) {
  const shown = measures(j);
  const { planned, actual } = j.vehicles;
  if (!j.goods.length && !planned) return null;
  return (
    <Panel title="Planned and what happened">
      <ul className="space-y-5">
        {j.goods.map((g) => (
          <li key={g.productId ?? g.name}>
            <p className="flex justify-between gap-3 text-sm"><span className="font-medium text-fg">{g.name}</span><span className="tabular-nums text-muted">Planned {num(g.planned ?? 0)} {g.unit}</span></p>
            {shown.length > 0 && <div className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">{shown.map(([k, label]) => <Meter key={k} label={label} value={(g[k] ?? 0)} of={g.planned ?? 0} text={`${num((g[k] ?? 0))} of ${num(g.planned ?? 0)} ${g.unit}`} />)}</div>}
          </li>
        ))}
        {planned && <li><Meter label="Vehicles used" value={actual} of={planned} text={`${num(actual)} of ${num(planned)}`} /></li>}
      </ul>
    </Panel>
  );
}

// ------------------------------------------------------------- linked records, sharing

function Linked({ plan: j, canChange, onAdd, onRemove }: { plan: Plan; canChange: boolean; onAdd: () => void; onRemove: (l: Plan['links'][number]) => void }) {
  const types = useRecordTypes();
  if (!types.length && !j.links.length) return null;
  return (
    <Panel title="What it is about" action={canChange && types.length > 0 && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={onAdd}>Link</Button>}>
      {!j.links.length && <p className="text-sm text-muted">Nothing linked. Link an order or shipment and the steps move by themselves.</p>}
      <ul className="space-y-2 text-sm">
        {j.links.map((l) => (
          <li key={l.id} className="flex items-center justify-between gap-2">
            <span className="min-w-0"><span className="text-muted">{RECORDS[l.recordType].label}</span> {types.includes(l.recordType) ? <TextLink href={RECORDS[l.recordType].href(l.recordId)}>{l.label}</TextLink> : <span className="text-fg">{l.label}</span>}</span>
            {canChange && <Button size="icon" variant="ghost" aria-label={`Remove ${l.label}`} icon={<X className="h-4 w-4" />} onClick={() => onRemove(l)} />}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function LinkDialog({ onLink, onClose, busy, error }: { onLink: (type: RecordType, id: string) => void; onClose: () => void; busy: boolean; error: string }) {
  const types = useLinkTypes();
  const [type, setType] = useState<RecordType>(types[0]);
  const [record, setRecord] = useState<Option | null>(null);
  return (
    <FormDialog title="Link a record" submitLabel="Link" onClose={onClose} onSubmit={() => record && onLink(type, record.id)} busy={busy} error={error}>
      <Select label="Kind of record" value={type} onChange={(e) => { setType(e.target.value as RecordType); setRecord(null); }}>{types.map((t) => <option key={t} value={t}>{RECORDS[t].label}</option>)}</Select>
      <SearchSelect key={type} label={RECORDS[type].label} required placeholder="Search by number" value={record} onChange={setRecord} url={recordsUrl(type)} toOption={toRecord} />
    </FormDialog>
  );
}

function ShareDialog({ url, business, title, onClose }: { url: string; business: string; title: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <Dialog open onClose={onClose} title="Share with your customer" footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
      <p className="text-sm text-muted">Anyone with this link sees the steps you marked for customers, and nothing else: no names, notes or amounts.</p>
      <div className="mt-4 flex items-end gap-2">
        <div className="min-w-0 flex-1"><Input label="Link" readOnly value={url} onFocus={(e) => e.target.select()} /></div>
        <Button variant="secondary" icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true), () => null)}>{copied ? 'Copied' : 'Copy'}</Button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button icon={<MessageCircle className="h-4 w-4" />} onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${business}: follow "${title}" here: ${url}`)}`, '_blank', 'noopener')}>Send on WhatsApp</Button>
        <Button variant="ghost" icon={<ExternalLink className="h-4 w-4" />} onClick={() => window.open(url, '_blank', 'noopener')}>See what they see</Button>
      </div>
    </Dialog>
  );
}
