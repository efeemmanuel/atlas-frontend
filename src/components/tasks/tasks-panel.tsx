/**
 * Tasks, on the dashboard only: follow-ups people give each other.
 * Chips with counts, search, a full filter panel, sort, a list or a board (drag a card to move it),
 * and a drawer to add or change a task. Anyone sees tasks given to them or made by them;
 * tasks.view shows their branches' tasks; tasks.manage adds and changes them.
 */
'use client';
import { CalendarClock, CheckCircle2, Circle, CircleDot, KanbanSquare, List, Plus, Trash2, UserRound } from 'lucide-react';
import { DragEvent, useCallback, useEffect, useState } from 'react';
import {
  ActiveFilters, Avatar, Badge, Button, ChoiceChips, Confirm, EmptyState, FilterButton, FilterDrawer, FilterSection, FormDrawer, Input, MultiChips, Notice, Pager, Panel,
  QuickFilters, SearchBox, SearchSelect, Segmented, Select, SortMenu, Textarea, Toolbar, useToast,
} from '@/components/ui';
import { api } from '@/lib/api';
import { day } from '@/lib/format';
import { useSession } from '@/lib/session';

export type Status = 'todo' | 'in_progress' | 'done';
export type Priority = 'low' | 'normal' | 'high' | 'urgent';
export interface Task {
  id: string;
  number: string;
  title: string;
  description: string | null;
  status: Status;
  priority: Priority;
  dueDate: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  createdByName: string | null;
  branchId: string | null;
  recordLabel: string | null;
  completedAt: string | null;
  updatedAt: string;
}
interface Summary { mine: number; overdue: number; dueToday: number; highPriority: number; unassigned: number; done7d: number; byStatus: Record<Status, number> }

const STATUS: { value: Status; label: string; icon: typeof Circle }[] = [
  { value: 'todo', label: 'To do', icon: Circle },
  { value: 'in_progress', label: 'In progress', icon: CircleDot },
  { value: 'done', label: 'Done', icon: CheckCircle2 },
];
const PRIORITY: { value: Priority; label: string; tone: 'neutral' | 'info' | 'warn' | 'bad' }[] = [
  { value: 'urgent', label: 'Urgent', tone: 'bad' },
  { value: 'high', label: 'High', tone: 'warn' },
  { value: 'normal', label: 'Normal', tone: 'info' },
  { value: 'low', label: 'Low', tone: 'neutral' },
];
const SORTS = [
  { value: 'due', label: 'Due soonest' },
  { value: 'priority', label: 'Priority' },
  { value: 'newest', label: 'Newest first' },
  { value: 'updated', label: 'Recently changed' },
];
/** Chip value -> API filters. */
const CHIPS: Record<string, Record<string, string>> = {
  '': { status: 'todo,in_progress' },
  mine: { assignee: 'me', status: 'todo,in_progress' },
  overdue: { due: 'overdue' },
  today: { due: 'today', status: 'todo,in_progress' },
  high: { priority: 'high,urgent', status: 'todo,in_progress' },
  unassigned: { assignee: 'none', status: 'todo,in_progress' },
  done: { status: 'done' },
};
const EMPTY = { q: '', chip: '', status: '', priority: '', assignee: '', assigneeLabel: '', due: '', dueFrom: '', dueTo: '', mine: '' };

const label = <T extends { value: string; label: string }>(list: T[], v: string) => list.find((x) => x.value === v)?.label ?? v;

/** compact: the narrow right-hand column of the dashboard (list only, details stacked). */
export function TasksPanel({ compact = false }: { compact?: boolean }) {
  const s = useSession();
  const toast = useToast();
  const manage = s.can('tasks.manage');
  const [chosenView, setView] = useState<'list' | 'board'>(() => (localStorage.getItem('atlas.tasks.view') as 'list' | 'board') || 'list');
  const view = compact ? 'list' : chosenView;
  const [f, setF] = useState(EMPTY);
  const [sort, setSort] = useState('due');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [panel, setPanel] = useState(false);
  const [rows, setRows] = useState<Task[]>();
  const [total, setTotal] = useState(0);
  const [today, setToday] = useState('');
  const [summary, setSummary] = useState<Summary>();
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Task | 'new' | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((n) => n + 1), []);

  const set = (c: Partial<typeof EMPTY>) => {
    setF((v) => ({ ...v, ...c }));
    setPage(1);
  };
  const advanced = !!(f.status || f.priority || f.assignee || f.due || f.mine);

  useEffect(() => {
    const chip = advanced ? {} : CHIPS[f.chip] ?? {};
    const own = Object.fromEntries(Object.entries({ q: f.q, status: f.status, priority: f.priority, assignee: f.assignee, due: f.due === 'custom' ? '' : f.due, dueFrom: f.due === 'custom' ? f.dueFrom : '', dueTo: f.due === 'custom' ? f.dueTo : '', mine: f.mine }).filter(([, x]) => x));
    // The board shows every status, so the open-only chip filter is dropped there.
    const base = view === 'board' && !f.status && !advanced ? Object.fromEntries(Object.entries(chip).filter(([k]) => k !== 'status')) : chip;
    const q = new URLSearchParams({ ...base, ...own, ...(s.branchId && { branchId: s.branchId }), sort, page: String(view === 'board' ? 1 : page), limit: String(view === 'board' ? 100 : limit) });
    let live = true;
    Promise.all([api<{ data: Task[]; total: number; today: string }>(`/tasks?${q}`), api<Summary>(`/tasks/summary${s.branchId ? `?branchId=${s.branchId}` : ''}`)])
      .then(([r, sum]) => {
        if (!live) return;
        setRows(r.data);
        setTotal(r.total);
        setToday(r.today);
        setSummary(sum);
        setError('');
      })
      .catch((e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [f, sort, page, limit, view, version, s.branchId, advanced]);

  const move = async (t: Task, status: Status) => {
    if (t.status === status) return;
    setRows((r) => r?.map((x) => (x.id === t.id ? { ...x, status } : x)));
    try {
      await api(`/tasks/${t.id}`, { method: 'PATCH', body: { status } });
      toast(status === 'done' ? `${t.number} done` : `${t.number} moved to ${label(STATUS, status).toLowerCase()}`);
    } catch (e) {
      toast((e as Error).message, 'bad');
    }
    reload();
  };

  const canMove = (t: Task) => manage || t.assigneeId === s.user.id;
  const tags = [
    ...(f.status ? [{ key: 'status', label: `Status: ${f.status.split(',').map((v) => label(STATUS, v)).join(', ')}`, onRemove: () => set({ status: '' }) }] : []),
    ...(f.priority ? [{ key: 'priority', label: `Priority: ${f.priority.split(',').map((v) => label(PRIORITY, v)).join(', ')}`, onRemove: () => set({ priority: '' }) }] : []),
    ...(f.assignee ? [{ key: 'assignee', label: `Given to: ${f.assignee === 'me' ? 'me' : f.assignee === 'none' ? 'nobody' : f.assigneeLabel || 'someone'}`, onRemove: () => set({ assignee: '', assigneeLabel: '' }) }] : []),
    ...(f.due ? [{ key: 'due', label: f.due === 'custom' ? `Due ${f.dueFrom || '…'} to ${f.dueTo || '…'}` : `Due: ${label(DUE, f.due)}`, onRemove: () => set({ due: '', dueFrom: '', dueTo: '' }) }] : []),
    ...(f.mine ? [{ key: 'mine', label: 'Made by me', onRemove: () => set({ mine: '' }) }] : []),
  ];

  return (
    <Panel
      pad={false}
      title={<span className="flex items-center gap-2">Tasks {summary && <span className="rounded-full bg-surface-2 px-2 text-xs font-medium tabular-nums text-muted">{summary.byStatus.todo + summary.byStatus.in_progress} open</span>}</span>}
      action={
        <div className="flex items-center gap-2">
          {!compact && <Segmented label="View" value={view} onChange={(v) => { setView(v); localStorage.setItem('atlas.tasks.view', v); }} items={[{ value: 'list', label: <><List /> List</> }, { value: 'board', label: <><KanbanSquare /> Board</> }]} />}
          {manage && <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>New task</Button>}
        </div>
      }
    >
      <Toolbar tiles={false} search={<SearchBox value={f.q} onChange={(q) => set({ q })} placeholder="Search title, number or record" />}>
        <FilterButton count={tags.length} onClick={() => setPanel(true)} />
        {view === 'list' && !compact && <SortMenu value={sort} onChange={setSort} options={SORTS} />}
      </Toolbar>
      <QuickFilters
        value={advanced ? '-' : f.chip}
        onChange={(chip) => set({ ...EMPTY, q: f.q, chip })}
        items={[
          { value: '', label: 'All open', count: summary ? summary.byStatus.todo + summary.byStatus.in_progress : null },
          { value: 'mine', label: 'My tasks', count: summary?.mine },
          { value: 'overdue', label: 'Overdue', count: summary?.overdue, tone: 'bad' },
          { value: 'today', label: 'Due today', count: summary?.dueToday, tone: 'warn' },
          { value: 'high', label: 'High priority', count: summary?.highPriority },
          { value: 'unassigned', label: 'Unassigned', count: summary?.unassigned, tone: 'info' },
          { value: 'done', label: 'Done', count: summary?.byStatus.done },
        ]}
      />
      <ActiveFilters items={tags} onClear={() => set({ ...EMPTY, q: f.q })} />
      {error && <div className="p-4"><Notice>{error}</Notice></div>}

      {view === 'list' ? (
        <>
          <TaskList compact={compact} rows={rows} today={today} canMove={canMove} onMove={move} onOpen={setEditing} filtered={!!(f.q || f.chip || tags.length)} manage={manage} onNew={() => setEditing('new')} />
          <Pager page={page} limit={limit} total={total} onChange={setPage} onLimit={compact ? undefined : (l) => { setLimit(l); setPage(1); }} />
        </>
      ) : (
        <TaskBoard rows={rows} today={today} canMove={canMove} onMove={move} onOpen={setEditing} />
      )}

      <FilterDrawer open={panel} onClose={() => setPanel(false)} eyebrow="Tasks" values={f} defaults={EMPTY} onApply={(d) => set({ ...(d as typeof EMPTY), chip: '' })}>
        {(d, put) => (
          <>
            <FilterSection title="Whose tasks">
              <ChoiceChips label="Given to" value={d.assignee === 'me' || d.assignee === 'none' || !d.assignee ? d.assignee : 'person'} onChange={(assignee) => put({ assignee: assignee === 'person' ? '' : assignee, assigneeLabel: '' })} items={[{ value: '', label: 'Anyone' }, { value: 'me', label: 'Given to me' }, { value: 'none', label: 'Unassigned' }]} />
              {manage && (
                <div className="sm:col-span-2">
                  <SearchSelect label="Given to a person" none="Anyone" url={(q) => `/tasks/people?q=${q}`} toOption={(p: { id: string; fullName: string; email: string }) => ({ id: p.id, label: p.fullName, note: p.email })} value={d.assignee && d.assignee !== 'me' && d.assignee !== 'none' ? { id: d.assignee, label: d.assigneeLabel } : null} onChange={(p) => put({ assignee: p?.id ?? '', assigneeLabel: p?.label ?? '' })} placeholder="Search people" />
                </div>
              )}
              <ChoiceChips label="Made by" value={d.mine} onChange={(mine) => put({ mine })} items={[{ value: '', label: 'Made by anyone' }, { value: 'true', label: 'Made by me' }]} />
            </FilterSection>
            <FilterSection title="Status and priority">
              <MultiChips label="Status" value={d.status} onChange={(status) => put({ status })} items={STATUS} />
              <MultiChips label="Priority" value={d.priority} onChange={(priority) => put({ priority })} items={PRIORITY} />
            </FilterSection>
            <FilterSection title="Due date">
              <ChoiceChips label="Due" value={d.due} onChange={(due) => put({ due })} items={DUE} />
              {d.due === 'custom' && (
                <>
                  <Input type="date" label="From" value={d.dueFrom} max={d.dueTo || undefined} onChange={(e) => put({ dueFrom: e.target.value })} />
                  <Input type="date" label="To" value={d.dueTo} min={d.dueFrom || undefined} onChange={(e) => put({ dueTo: e.target.value })} />
                </>
              )}
            </FilterSection>
          </>
        )}
      </FilterDrawer>

      {editing && <TaskDrawer task={editing === 'new' ? null : editing} manage={manage} canMove={editing !== 'new' && canMove(editing)} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </Panel>
  );
}

const DUE = [
  { value: '', label: 'Any time' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Next 7 days' },
  { value: 'none', label: 'No due date' },
  { value: 'custom', label: 'Custom' },
];

function DueBadge({ t, today }: { t: Task; today: string }) {
  if (!t.dueDate) return <span className="text-xs text-muted">No due date</span>;
  const late = t.status !== 'done' && today && t.dueDate < today;
  const now = t.status !== 'done' && t.dueDate === today;
  if (late) {
    const days = Math.round((Date.parse(today) - Date.parse(t.dueDate)) / 864e5);
    return <Badge tone="bad">{days === 1 ? '1 day overdue' : `${days} days overdue`}</Badge>;
  }
  if (now) return <Badge tone="warn">Due today</Badge>;
  return <span className="inline-flex items-center gap-1 text-xs text-muted"><CalendarClock className="h-3.5 w-3.5" />{day(t.dueDate)}</span>;
}

function PriorityBadge({ p }: { p: Priority }) {
  const x = PRIORITY.find((i) => i.value === p)!;
  return <Badge tone={x.tone} dot={false}>{x.label}</Badge>;
}

function Who({ t }: { t: Task }) {
  return t.assigneeName ? (
    <span className="flex min-w-0 items-center gap-2 text-sm"><Avatar name={t.assigneeName} size="sm" /><span className="truncate">{t.assigneeName}</span></span>
  ) : (
    <span className="flex items-center gap-2 text-sm text-muted"><span className="flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-line"><UserRound className="h-3.5 w-3.5" /></span>Unassigned</span>
  );
}

function TaskList({ compact, rows, today, canMove, onMove, onOpen, filtered, manage, onNew }: { compact?: boolean; rows?: Task[]; today: string; canMove: (t: Task) => boolean; onMove: (t: Task, s: Status) => void; onOpen: (t: Task) => void; filtered: boolean; manage: boolean; onNew: () => void }) {
  if (!rows) return <div className="space-y-2 p-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-ctl bg-surface-2" />)}</div>;
  if (!rows.length) {
    return filtered
      ? <EmptyState title="No tasks match">Try another chip or fewer filters.</EmptyState>
      : <EmptyState title="No open tasks" action={manage && <Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={onNew}>Add a task</Button>}>Follow-ups you give your team show here.</EmptyState>;
  }
  return (
    <ul className="divide-y divide-line border-t border-line">
      {rows.map((t) => {
        const done = t.status === 'done';
        return (
          <li key={t.id} className="group flex items-center gap-3 px-4 py-3 transition hover:bg-surface-2/60">
            <button type="button" disabled={!canMove(t)} onClick={() => onMove(t, done ? 'todo' : 'done')} aria-label={done ? `Reopen ${t.title}` : `Mark ${t.title} done`} className="shrink-0 rounded-full text-muted transition hover:text-ok disabled:opacity-40">
              {done ? <CheckCircle2 className="h-5 w-5 text-ok" /> : t.status === 'in_progress' ? <CircleDot className="h-5 w-5 text-info" /> : <Circle className="h-5 w-5" />}
            </button>
            <button type="button" onClick={() => onOpen(t)} className="min-w-0 flex-1 text-left">
              <span className="flex flex-wrap items-center gap-2">
                <span className={`truncate text-sm font-medium ${done ? 'text-muted line-through' : 'text-fg'}`}>{t.title}</span>
                <PriorityBadge p={t.priority} />
              </span>
              <span className="mt-0.5 block truncate text-xs text-muted">{t.number}{t.recordLabel && ` · ${t.recordLabel}`}{!compact && t.createdByName && ` · from ${t.createdByName}`}</span>
              {compact && (
                <span className="mt-2 flex items-center justify-between gap-2">
                  {t.assigneeName ? <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted"><Avatar name={t.assigneeName} size="sm" /><span className="truncate">{t.assigneeName}</span></span> : <span className="text-xs text-muted">Unassigned</span>}
                  <DueBadge t={t} today={today} />
                </span>
              )}
            </button>
            {!compact && <div className="hidden w-44 md:block"><Who t={t} /></div>}
            {!compact && <div className="hidden w-32 text-right sm:block"><DueBadge t={t} today={today} /></div>}
          </li>
        );
      })}
    </ul>
  );
}

function TaskBoard({ rows, today, canMove, onMove, onOpen }: { rows?: Task[]; today: string; canMove: (t: Task) => boolean; onMove: (t: Task, s: Status) => void; onOpen: (t: Task) => void }) {
  const [over, setOver] = useState<Status | null>(null);
  const drop = (e: DragEvent, status: Status) => {
    e.preventDefault();
    setOver(null);
    const t = rows?.find((x) => x.id === e.dataTransfer.getData('text/plain'));
    if (t && canMove(t)) onMove(t, status);
  };
  return (
    <div className="grid gap-3 border-t border-line p-4 md:grid-cols-3">
      {STATUS.map((col) => {
        const items = (rows ?? []).filter((t) => t.status === col.value);
        const I = col.icon;
        return (
          <section key={col.value} onDragOver={(e) => { e.preventDefault(); setOver(col.value); }} onDragLeave={() => setOver(null)} onDrop={(e) => drop(e, col.value)}
            className={`flex min-h-48 flex-col rounded-panel border p-2.5 transition ${over === col.value ? 'border-brand bg-brand-soft' : 'border-line bg-surface-2/40'}`}>
            <h3 className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold text-fg"><I className="h-4 w-4 text-muted" />{col.label}<span className="ml-auto rounded-full bg-surface px-2 text-xs tabular-nums text-muted">{items.length}</span></h3>
            <div className="space-y-2">
              {!rows && <div className="h-20 animate-pulse rounded-ctl bg-surface" />}
              {items.map((t) => (
                <article key={t.id} draggable={canMove(t)} onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)} onClick={() => onOpen(t)}
                  className={`cursor-pointer rounded-ctl border border-line bg-surface p-3 shadow-sm transition hover:border-brand/50 ${canMove(t) ? 'active:cursor-grabbing' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-sm font-medium ${t.status === 'done' ? 'text-muted line-through' : 'text-fg'}`}>{t.title}</p>
                    <PriorityBadge p={t.priority} />
                  </div>
                  <p className="mt-1 text-xs text-muted">{t.number}{t.recordLabel && ` · ${t.recordLabel}`}</p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    {t.assigneeName ? <span title={t.assigneeName}><Avatar name={t.assigneeName} size="sm" /></span> : <span className="text-xs text-muted">Unassigned</span>}
                    <DueBadge t={t} today={today} />
                  </div>
                </article>
              ))}
              {rows && !items.length && <p className="px-1 py-6 text-center text-xs text-muted">Drop a task here</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function TaskDrawer({ task, manage, canMove, onClose, onSaved }: { task: Task | null; manage: boolean; canMove: boolean; onClose: () => void; onSaved: () => void }) {
  const s = useSession();
  const toast = useToast();
  const start = {
    title: task?.title ?? '',
    description: task?.description ?? '',
    priority: task?.priority ?? 'normal',
    status: task?.status ?? 'todo',
    dueDate: task?.dueDate ?? '',
    assignee: task?.assigneeId ? { id: task.assigneeId, label: task.assigneeName ?? '' } : null as { id: string; label: string } | null,
    branchId: task?.branchId ?? s.branchId ?? '',
  };
  const [f, setF] = useState(start);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const put = (c: Partial<typeof start>) => setF((v) => ({ ...v, ...c }));
  const readOnly = !manage && !canMove;

  async function save() {
    setBusy(true);
    setError('');
    try {
      const body = manage
        ? { title: f.title, description: f.description || null, priority: f.priority, status: f.status, dueDate: f.dueDate || null, assigneeId: f.assignee?.id ?? null, branchId: f.branchId || null }
        : { status: f.status };
      if (task) await api(`/tasks/${task.id}`, { method: 'PATCH', body });
      else await api('/tasks', { method: 'POST', body });
      toast(task ? `${task.number} saved` : 'Task added');
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  async function remove() {
    if (!task) return;
    setBusy(true);
    try {
      await api(`/tasks/${task.id}`, { method: 'DELETE' });
      toast(`${task.number} deleted`);
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setDeleting(false);
    }
    setBusy(false);
  }

  return (
    <>
      <FormDrawer
        title={task ? task.number : 'New task'}
        onClose={onClose}
        onSubmit={save}
        submitLabel={task ? 'Save' : 'Add task'}
        busy={busy}
        error={error}
        dirty={JSON.stringify(f) !== JSON.stringify(start)}
        readOnly={readOnly}
        actions={task && s.can('tasks.delete') && <Button variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => setDeleting(true)}>Delete</Button>}
      >
        <Input label="Title" required minLength={2} maxLength={200} value={f.title} disabled={!manage} onChange={(e) => put({ title: e.target.value })} placeholder="Call Bisi about the short delivery" />
        <Textarea label="Details" maxLength={2000} rows={3} value={f.description} disabled={!manage} onChange={(e) => put({ description: e.target.value })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Status" value={f.status} disabled={!manage && !canMove} onChange={(e) => put({ status: e.target.value as Status })}>
            {STATUS.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
          </Select>
          <Select label="Priority" value={f.priority} disabled={!manage} onChange={(e) => put({ priority: e.target.value as Priority })}>
            {PRIORITY.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
          </Select>
          <Input type="date" label="Due date" value={f.dueDate} disabled={!manage} onChange={(e) => put({ dueDate: e.target.value })} />
          {s.branches.length > 1 && (
            <Select label="Branch" value={f.branchId} disabled={!manage} onChange={(e) => put({ branchId: e.target.value })} help="Who else can see it">
              <option value="">Whole business</option>
              {s.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </Select>
          )}
        </div>
        {manage ? (
          <SearchSelect label="Give to" none="Nobody yet" url={(q) => `/tasks/people?q=${q}`} toOption={(p: { id: string; fullName: string; email: string }) => ({ id: p.id, label: p.fullName, note: p.email })} value={f.assignee} onChange={(p) => put({ assignee: p ? { id: p.id, label: p.label } : null })} placeholder="Search people" />
        ) : (
          task && <div><p className="mb-1.5 text-sm font-medium text-fg">Given to</p><Who t={task} /></div>
        )}
        {task && <p className="text-xs text-muted">{task.createdByName ? `Added by ${task.createdByName}. ` : ''}{task.recordLabel ? `For ${task.recordLabel}.` : ''}</p>}
      </FormDrawer>
      <Confirm open={deleting} onClose={() => setDeleting(false)} onConfirm={remove} title={`Delete ${task?.number}?`} confirmLabel="Delete" danger busy={busy}>This task will be removed for everyone. This can&apos;t be undone.</Confirm>
    </>
  );
}
