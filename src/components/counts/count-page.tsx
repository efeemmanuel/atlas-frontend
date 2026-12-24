/** One stock count: filled in by whoever counts, then checked and approved by somebody else. */
'use client';
import { Ban, Check, FileSpreadsheet, FileUp, MoreHorizontal, RotateCcw, Send, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ExportMenu } from '@/components/exports/export-button';
import { useGet } from '@/components/platform/types';
import { Badge, Button, Confirm, Fact, Facts, FilePicker, FormDialog, Menu, MenuItem, Notice, Panel, RecordPage, StatCard, StatStrip, Steps, Switch, Textarea, TextLink, Timeline, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, num, when } from '@/lib/format';
import { text, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { CountReview } from './count-review';
import { CountSheet } from './count-sheet';
import { Sheet, STATUS_TONES, STATUS_WORDS } from './types';

const BACK = { href: '/stock-counts', label: 'Stock counts' };
const EVENTS: Record<string, [string, string]> = { started: ['Started', 'pending'], submitted: ['Sent for approval', 'awaiting_check'], taken_back: ['Taken back to correct', 'pending'], recount: ['Sent back to count again', 'recount'], approved: ['Approved', 'done'], cancelled: ['Cancelled', 'failed'] };
type Asking = '' | 'submit' | 'approve' | 'recount' | 'cancel' | 'file' | 'back';

export function CountPage({ id }: { id: string }) {
  const s = useSession();
  const toast = useToast();
  const { data: c, error, set: setSheet } = useGet<Sheet>(`/stock-counts/${id}`);
  const [asking, setAsking] = useState<Asking>('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const flush = useRef<(() => Promise<string>) | null>(null);
  const latest = useRef<Sheet | null>(null);
  // Bringing in another sheet (a file, a recount) starts the grid afresh; saving its own cells doesn't.
  const [round, setRound] = useState(0);

  const cells = useCallback((saved: Record<string, { counted: number | null; note: string | null }>, totals: Sheet['totals']) => {
    const now = latest.current;
    if (!now) return;
    setSheet({ ...now, totals: { ...now.totals, ...totals }, lines: now.lines.map((l) => (saved[l.id] ? { ...l, ...saved[l.id], recount: saved[l.id].counted === null ? l.earlier.length > 0 : false } : l)) });
  }, [setSheet]);
  useEffect(() => { latest.current = c ?? null; });

  if (!c) return <RecordPage back={BACK} title="Stock count" error={error} loading />;
  const tz = s.branding.timezone;
  const done = (next: Sheet, words: string) => { setSheet(next); setPicked(new Set()); setAsking(''); setRound((r) => r + 1); toast(words); };
  /** What is typed goes to Atlas before the sheet is sent, taken as a file or replaced by one. */
  const first = async (then: Asking) => {
    const problem = (await flush.current?.()) ?? '';
    if (problem) toast(problem, 'bad');
    else setAsking(then);
  };
  const t = c.totals;
  const mine = c.canFill && c.status === 'counting';
  const step = { counting: 0, submitted: 1, approved: 2, cancelled: 1 }[c.status];
  const accuracy = t.matched === undefined || !t.counted ? null : Math.round((t.matched / t.counted) * 1000) / 10;

  return (
    <RecordPage
      back={BACK} title={c.name ?? c.number} wide
      badge={<Badge tone={STATUS_TONES[c.status]}>{STATUS_WORDS[c.status]}</Badge>}
      subtitle={`${c.name ? `${c.number}, ` : ''}${c.location.name}${c.dueOn && c.status === 'counting' ? `, due ${day(c.dueOn)}` : ''}`}
      steps={<Steps label="How far this count is" current={step} finished={c.status === 'approved'} failed={c.status === 'cancelled'} items={[
        { label: 'Counted', at: c.submittedAt ? when(c.submittedAt, tz) : `${num(t.counted)} of ${num(t.lines)}` },
        { label: c.status === 'cancelled' ? 'Cancelled' : 'Checked', at: c.decidedAt ? when(c.decidedAt, tz) : undefined },
        { label: 'Stock put right', at: c.adjustment?.number },
      ]} />}
      actions={
        <>
          {(mine || s.can('counts.export')) && <span onClickCapture={mine ? () => { void flush.current?.(); } : undefined}><ExportMenu path={`/stock-counts/${id}/file`} count={t.lines} /></span>}
          {mine && <Button variant="secondary" icon={<FileUp className="h-4 w-4" />} onClick={() => first('file')}>Bring in a filled sheet</Button>}
          {c.canDecide && <Button variant="secondary" icon={<RotateCcw className="h-4 w-4" />} onClick={() => (picked.size ? setAsking('recount') : toast('Tick the lines to count again first.', 'bad'))}>Count again{picked.size ? ` (${picked.size})` : ''}</Button>}
          {c.canDecide && <Button icon={<Check className="h-4 w-4" />} onClick={() => setAsking('approve')}>Approve</Button>}
          {mine && <Button icon={<Send className="h-4 w-4" />} onClick={() => first('submit')}>Send for approval</Button>}
          {c.canTakeBack && <Button variant="secondary" icon={<Undo2 className="h-4 w-4" />} onClick={() => setAsking('back')}>Take back</Button>}
          {c.canCancel && <Menu trigger={() => <Button size="icon" variant="secondary" aria-label="More" icon={<MoreHorizontal className="h-4 w-4" />} />}><MenuItem danger icon={<Ban />} onClick={() => setAsking('cancel')}>Cancel this count</MenuItem></Menu>}
        </>
      }
    >
      {mine && t.recount > 0 && <Notice tone="warn" title={`${t.recount === 1 ? '1 line has' : `${num(t.recount)} lines have`} to be counted again`}>{c.history.findLast((h) => h.what === 'recount')?.note}</Notice>}
      {c.status === 'submitted' && !c.canDecide && <Notice tone="info">Waiting for {c.waitingFor.length ? list(c.waitingFor) : 'somebody who may approve it'}. Stock changes only after that.</Notice>}
      {c.surprise && c.status === 'counting' && <Notice tone="info">Atlas started this count by chance. {mine ? 'Please count now, before goods move again.' : 'It should be counted straight away.'}</Notice>}
      {c.outsideOnly && c.status === 'submitted' && <Notice tone="warn">Goods are missing, so somebody from outside this branch decides.</Notice>}
      {c.alone && <Notice tone="warn">You counted this yourself. You can approve it only because nobody else here may. Give somebody else the permission &ldquo;Approve stock counts&rdquo; so two people always look.</Notice>}
      {mine && c.blind && <Notice tone="info">Count what is really there. The system&apos;s own figures are kept out of sight until somebody checks your count.</Notice>}

      {t.matched !== undefined && t.counted > 0 && (
        <StatStrip>
          <StatCard label="Lines counted" value={`${num(t.counted)} of ${num(t.lines)}`} hint={t.counted < t.lines ? 'The rest stays as it is' : 'All of them'} />
          <StatCard label="Match the system" about="Lines where the count was the same as what the system said, out of all lines counted." value={accuracy === null ? '—' : `${num(accuracy)}%`} hint={`${num(t.matched)} lines`} />
          <StatCard label="Short" value={num(t.short ?? 0)} hint="Less on the shelf" tone={t.short ? 'bad' : undefined} />
          <StatCard label="Over" value={num(t.over ?? 0)} hint="More on the shelf" tone={t.over ? 'warn' : undefined} />
        </StatStrip>
      )}

      {mine ? <CountSheet key={round} sheet={c} onSheet={setSheet} onCells={cells} flushRef={flush} /> : <CountReview key={`${c.status}${round}`} sheet={c} {...(c.canDecide && { picked, onPick: setPicked })} />}

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title="About this count">
          <Facts>
            <Fact label="Warehouse">{c.location.name}</Fact>
            <Fact label="Who counts">{c.counters.length ? list(c.counters) : 'Anyone there who may count'}</Fact>
            <Fact label="Started">{`${when(c.startedAt, tz)}${c.startedBy ? ` by ${c.startedBy}` : ''}`}</Fact>
            <Fact label="Due">{c.dueOn && day(c.dueOn)}</Fact>
            <Fact label="System figures">{c.blind ? 'Hidden while counting' : 'Shown while counting'}</Fact>
            <Fact label="Stock put right with">{c.adjustment ? (s.can('inventory.view') ? <TextLink href={`/stock-adjustments?open=${c.adjustment.id}`}>{c.adjustment.number}</TextLink> : c.adjustment.number) : c.status === 'approved' ? 'Nothing to change' : null}</Fact>
            <Fact label="Note">{c.note}</Fact>
          </Facts>
        </Panel>
        <Panel title="History"><Timeline items={c.history.map((h) => ({ id: h.id, status: EVENTS[h.what]?.[1] ?? 'pending', label: `${EVENTS[h.what]?.[0] ?? h.what}${h.by ? ` by ${h.by}` : ''}`, at: when(h.at, tz), note: h.note }))} /></Panel>
      </div>

      {asking === 'submit' && <Submit sheet={c} onClose={() => setAsking('')} onDone={(x) => done(x, 'Sent for approval.')} />}
      {asking === 'approve' && <Approve sheet={c} onClose={() => setAsking('')} onDone={(x) => done(x, x.adjustment ? 'Approved. Stock is put right.' : 'Approved. Everything matched.')} />}
      {asking === 'recount' && <Reason title={`Count ${picked.size === 1 ? 'this line' : `these ${picked.size} lines`} again?`} label="Why?" help="Whoever counted sees this, and so does the history." submitLabel="Send back" path={`/stock-counts/${id}/recount`} body={(note) => ({ lineIds: [...picked], note })} onClose={() => setAsking('')} onDone={(x) => done(x, 'Sent back to be counted again.')} />}
      {asking === 'cancel' && <Reason danger title={`Cancel ${c.number}?`} label="Why is it cancelled?" help="Nothing in your stock changes. What was counted stays on record." submitLabel="Cancel the count" path={`/stock-counts/${id}/cancel`} body={(reason) => ({ reason })} onClose={() => setAsking('')} onDone={(x) => done(x, 'Cancelled. No stock changed.')} />}
      {asking === 'file' && <BringIn sheet={c} onClose={() => setAsking('')} onSheet={(x) => { setSheet(x); setRound((r) => r + 1); }} />}
      <Confirm open={asking === 'back'} onClose={() => setAsking('')} title="Take it back?" confirmLabel="Take back" onConfirm={() => { setAsking(''); api<Sheet>(`/stock-counts/${id}/take-back`, { method: 'POST' }).then((x) => done(x, 'It is yours again to correct.'), (e) => toast(e.message, 'bad')); }}>You can correct the sheet and send it again.</Confirm>
    </RecordPage>
  );
}

const list = (names: string[]) => new Intl.ListFormat('en-GB').format(names);

type Ask = { onClose: () => void; onDone: (s: Sheet) => void };

function Submit({ sheet: c, onClose, onDone }: Ask & { sheet: Sheet }) {
  const { busy, error, run } = useSave();
  const left = c.totals.lines - c.totals.counted;
  const [partial, setPartial] = useState(false);
  const [note, setNote] = useState('');
  return (
    <FormDialog title="Send for approval?" submitLabel="Send" onClose={onClose} busy={busy} error={error} onSubmit={() => run(async () => onDone(await api<Sheet>(`/stock-counts/${c.id}/submit`, { method: 'POST', body: { partial, note: text(note) } })))}>
      <p className="text-sm text-muted">Somebody else checks it. Stock changes only when they approve. Until then you can take it back.</p>
      {left > 0 && <Notice tone="warn">{left === 1 ? '1 line is' : `${num(left)} lines are`} not counted. If there is nothing on the shelf, go back and enter 0.</Notice>}
      {left > 0 && <Switch checked={partial} onChange={setPartial} label="Send it anyway" help="The stock of lines that were not counted stays as it is." />}
      <Textarea label="Note for whoever checks it" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}

function Approve({ sheet: c, onClose, onDone }: Ask & { sheet: Sheet }) {
  const { busy, error, run } = useSave();
  const [note, setNote] = useState('');
  const off = (c.totals.short ?? 0) + (c.totals.over ?? 0), left = c.totals.lines - c.totals.counted;
  const moved = c.lines.some((l) => l.onHand !== null && l.expected !== null && l.onHand !== l.expected);
  return (
    <FormDialog title={`Approve ${c.number}?`} submitLabel="Approve" onClose={onClose} busy={busy} error={error} onSubmit={() => run(async () => onDone(await api<Sheet>(`/stock-counts/${c.id}/approve`, { method: 'POST', body: { note: text(note) } })))}>
      <p className="text-sm text-muted">{off ? `Stock at ${c.location.name} is put right on ${off === 1 ? '1 line' : `${num(off)} lines`} straight away. This can't be undone; a mistake is put right with another count.` : `Everything matches, so no stock changes at ${c.location.name}.`}</p>
      {left > 0 && <Notice tone="info">{left === 1 ? '1 line was' : `${num(left)} lines were`} not counted and stay{left === 1 ? 's' : ''} as {left === 1 ? 'it is' : 'they are'}.</Notice>}
      {moved && off > 0 && <Notice tone="info">Some goods moved after they were counted. Only the difference is put right, on top of what moved.</Notice>}
      <Textarea label="Note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}

function Reason({ title, label, help, submitLabel, danger, path, body, onClose, onDone }: Ask & { title: string; label: string; help: string; submitLabel: string; danger?: boolean; path: string; body: (words: string) => object }) {
  const { busy, error, run } = useSave();
  const [words, setWords] = useState('');
  return (
    <FormDialog title={title} submitLabel={submitLabel} danger={danger} onClose={onClose} busy={busy} error={error} onSubmit={() => run(async () => onDone(await api<Sheet>(path, { method: 'POST', body: body(words) })))}>
      <Textarea label={label} help={help} required minLength={3} maxLength={460} value={words} onChange={(e) => setWords(e.target.value)} />
    </FormDialog>
  );
}

function BringIn({ sheet: c, onClose, onSheet }: { sheet: Sheet; onClose: () => void; onSheet: (s: Sheet) => void }) {
  const { busy, error, run } = useSave();
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<{ saved: number; problems: { row: number; message: string }[] } | null>(null);
  const send = () => run(async () => {
    const form = new FormData();
    form.append('file', file!);
    const r = await api<{ saved: number; problems: { row: number; message: string }[]; sheet: Sheet }>(`/stock-counts/${c.id}/file`, { method: 'POST', body: form });
    onSheet(r.sheet);
    if (r.problems.length) return setResult(r);
    toast(`${num(r.saved)} ${r.saved === 1 ? 'line' : 'lines'} filled in from the file.`);
    onClose();
  });
  return (
    <FormDialog title="Bring in a filled sheet" submitLabel={result ? 'Done' : 'Bring it in'} onClose={onClose} busy={busy} error={error} onSubmit={result ? onClose : send}>
      {result ? (
        <>
          <Notice tone="warn" title={`${num(result.saved)} ${result.saved === 1 ? 'line' : 'lines'} filled in, ${num(result.problems.length)} left out`}>Correct these in the file and bring it in again, or type them on the sheet.</Notice>
          <ul className="space-y-1.5 text-sm">{result.problems.map((p) => <li key={p.row} className="flex gap-3"><span className="w-14 shrink-0 text-xs leading-5 text-muted">Row {p.row}</span><span className="text-fg">{p.message}</span></li>)}</ul>
        </>
      ) : (
        <>
          <p className="flex gap-2 text-sm text-muted"><FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0" />Take this sheet with Export, fill in the Counted column, and bring it back here. Lines left empty stay as they are. Bring it back before goods come in or go out.</p>
          <FilePicker label="Your sheet" accept=".xlsx,.csv" help="Excel or CSV" required file={file} onChange={setFile} />
        </>
      )}
    </FormDialog>
  );
}
