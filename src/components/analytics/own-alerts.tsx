/** Alerts each person sets on a figure: "tell me when late deliveries go above 10 this week". */
'use client';
import { BellRing, Pause, Pencil, Play, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Badge, Button, EmptyState, FormDrawer, Input, Notice, Panel, Select, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, num } from '@/lib/format';
import { useSession } from '@/lib/session';
import { MEASURES, NAMES, TabProps } from './types';

type Window = 'today' | 'week' | 'month' | '7d' | '30d';
type Test = 'above' | 'below' | 'rise' | 'fall';
interface Alert { id: string; name: string; figure: string; window: Window; test: Test; value: number; branchId: string | null; email: boolean; sms: boolean; active: boolean; lastValue: number | null; checkedAt: string | null; firedAt: string | null }
interface Hit { id: string; message: string; firedAt: string }
interface Own { id: string; name: string; visible: boolean }

const WINDOW: Record<Window, string> = { today: 'today', week: 'this week', month: 'this month', '7d': 'in the last 7 days', '30d': 'in the last 30 days' };
const TEST: Record<Test, string> = { above: 'goes above', below: 'is below', rise: 'rises by', fall: 'falls by' };
const BLANK = { name: '', figure: '', window: 'week' as Window, test: 'above' as Test, value: '', branchId: '', email: true, sms: false };

export function AlertsTab({ d }: TabProps) {
  const s = useSession();
  const toast = useToast();
  const list = useGet<Alert[]>('/analytics/alerts');
  const own = useGet<Own[]>('/analytics/figures').data?.filter((f) => f.visible) ?? [];
  const [editing, setEditing] = useState<Alert | 'new' | null>(null);
  const nameOf = (figure: string) => (figure.startsWith('c:') ? own.find((f) => `c:${f.id}` === figure)?.name ?? 'One of your figures' : figure in MEASURES ? MEASURES[figure as keyof typeof MEASURES][0] : figure);
  const rule = (a: Pick<Alert, 'figure' | 'window' | 'test' | 'value'>) => `${nameOf(a.figure)} ${TEST[a.test]} ${a.test === 'rise' || a.test === 'fall' ? `${num(a.value)}%` : num(a.value)} ${WINDOW[a.window]}`;

  const act = async (what: () => Promise<unknown>, done: string) => {
    try { await what(); toast(done); list.reload(); } catch (e) { toast((e as Error).message, 'bad'); }
  };
  const check = (a: Alert) => act(async () => {
    const r = await api<{ told: boolean }>(`/analytics/alerts/${a.id}/check`, { method: 'POST' });
    if (!r.told) throw new Error(`${a.name}: nothing to tell right now${a.firedAt ? ', or you were already told this period' : ''}.`);
  }, `${a.name}: you were told`);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted">Be told when a figure crosses a line. Atlas checks every 15 minutes and tells you once each period, in the bell and, if you like, by email or SMS. “Below”, “rises” and “falls” on today, this week or this month are judged once that period is over.</p>
        <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>Set an alert</Button>
      </div>
      {list.error && <Notice>{list.error}</Notice>}
      {list.data && !list.data.length ? (
        <Panel><EmptyState art={<BellRing className="h-10 w-10 text-brand" />} title="No alerts yet">For example: late deliveries above 10 this week, or delivery costs rising by 20% in the last 30 days.</EmptyState></Panel>
      ) : (
        <Panel>
          <ul className="divide-y divide-line">
            {list.data?.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 font-medium text-fg">{a.name}{!a.active && <Badge tone="neutral">Paused</Badge>}{a.firedAt && <Badge tone="warn">Told {ago(a.firedAt)}</Badge>}</span>
                  <span className="block text-sm text-muted">When {rule(a).charAt(0).toLowerCase() + rule(a).slice(1)}{a.branchId ? ` · ${s.branches.find((b) => b.id === a.branchId)?.name ?? 'one branch'}` : ''} · {['bell', a.email && 'email', a.sms && 'SMS'].filter(Boolean).join(', ')}</span>
                  {a.checkedAt && <span className="block text-xs text-muted">Last looked {ago(a.checkedAt)}{a.lastValue !== null ? `: ${num(Math.round(a.lastValue * 100) / 100)}` : ''}</span>}
                </span>
                <span className="flex shrink-0 gap-1">
                  <Button variant="ghost" size="sm" icon={<RefreshCw className="h-4 w-4" />} onClick={() => check(a)} aria-label={`Check ${a.name} now`}>Check now</Button>
                  <Button variant="ghost" size="sm" icon={a.active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} aria-label={a.active ? `Pause ${a.name}` : `Start ${a.name}`} onClick={() => act(() => api(`/analytics/alerts/${a.id}`, { method: 'PATCH', body: { active: !a.active } }), a.active ? `${a.name} paused` : `${a.name} started`)} />
                  <Button variant="ghost" size="sm" icon={<Pencil className="h-4 w-4" />} aria-label={`Change ${a.name}`} onClick={() => setEditing(a)} />
                  <Button variant="ghost" size="sm" icon={<Trash2 className="h-4 w-4" />} aria-label={`Remove ${a.name}`} onClick={() => confirm(`Remove "${a.name}"?`) && act(() => api(`/analytics/alerts/${a.id}`, { method: 'DELETE' }), `${a.name} removed`)} />
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {editing && <AlertForm alert={editing === 'new' ? null : editing} figures={[...NAMES.filter((m) => d.now[m] !== undefined).map((m) => ({ id: m, name: MEASURES[m][0] })), ...own.map((f) => ({ id: `c:${f.id}`, name: `${f.name} (yours)` }))]} rule={rule} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />}
    </div>
  );
}

function AlertForm({ alert, figures, rule, onClose, onSaved }: { alert: Alert | null; figures: { id: string; name: string }[]; rule: (a: Pick<Alert, 'figure' | 'window' | 'test' | 'value'>) => string; onClose: () => void; onSaved: () => void }) {
  const s = useSession();
  const toast = useToast();
  const [f, setF] = useState(alert ? { ...alert, value: String(alert.value), branchId: alert.branchId ?? '' } : { ...BLANK, figure: figures[0]?.id ?? '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const hits = useGet<Hit[]>(alert ? `/analytics/alerts/${alert.id}/hits` : null).data ?? [];
  const pct = f.test === 'rise' || f.test === 'fall';
  const save = async () => {
    setBusy(true); setError('');
    try {
      const body = { name: f.name || rule({ ...f, value: Number(f.value) || 0 }), figure: f.figure, window: f.window, test: f.test, value: Number(f.value), branchId: f.branchId || null, email: f.email, sms: f.sms };
      await api(alert ? `/analytics/alerts/${alert.id}` : '/analytics/alerts', { method: alert ? 'PATCH' : 'POST', body });
      toast(alert ? 'Alert saved' : 'Alert set');
      onSaved();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <FormDrawer title={alert ? `Change ${alert.name}` : 'Set an alert'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty submitLabel={alert ? 'Save' : 'Set it'}>
      <Select label="Figure" required value={f.figure} onChange={(e) => setF({ ...f, figure: e.target.value })}>
        {figures.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </Select>
      <Select label="Tell me when it" value={f.test} onChange={(e) => setF({ ...f, test: e.target.value as Test })}>
        <option value="above">goes above</option><option value="below">is below</option><option value="rise">rises by (against the period before)</option><option value="fall">falls by (against the period before)</option>
      </Select>
      <Input label={pct ? 'By how many %' : 'This number'} type="number" step="any" required min={pct ? 1 : undefined} value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} />
      <Select label="Over" value={f.window} onChange={(e) => setF({ ...f, window: e.target.value as Window })}>
        <option value="today">Today</option><option value="week">This week (from Monday)</option><option value="month">This month</option><option value="7d">The last 7 days</option><option value="30d">The last 30 days</option>
      </Select>
      {s.branches.length > 1 && (
        <Select label="Branch" value={f.branchId} onChange={(e) => setF({ ...f, branchId: e.target.value })}>
          <option value="">All my branches</option>
          {s.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </Select>
      )}
      <Input label="Name (optional)" maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={f.figure ? rule({ ...f, value: Number(f.value) || 0 }) : 'Too many late deliveries'} />
      <Switch label="Also by email" checked={f.email} onChange={(email) => setF({ ...f, email })} />
      <Switch label="Also by SMS" help="To the phone number on your profile, if your business has an SMS service connected." checked={f.sms} onChange={(sms) => setF({ ...f, sms })} />
      {hits.length > 0 && (
        <div>
          <p className="mb-1 text-sm font-medium text-fg">Told you</p>
          <ul className="space-y-1 text-sm text-muted">{hits.slice(0, 10).map((h) => <li key={h.id}>{ago(h.firedAt)}: {h.message}</li>)}</ul>
        </div>
      )}
    </FormDrawer>
  );
}
