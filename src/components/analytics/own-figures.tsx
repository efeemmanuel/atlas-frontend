/** The business's own figures: cards, one over time, and a drawer to make and change them. */
'use client';
import { Pencil, Plus, Sigma, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { axis, ChartPanel, short, Tip } from '@/components/charts';
import { withQuery } from '@/components/command/data';
import { useGet } from '@/components/platform/types';
import { Button, EmptyState, FormDrawer, Input, ListSelect, Notice, Panel, Select, StatCard, StatStrip, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { change, money, num } from '@/lib/format';
import { useSession } from '@/lib/session';
import { pointName } from './charts';
import { Measure, MEASURES, NAMES, Overview } from './types';

type Kind = 'number' | 'money' | 'percent';
interface Def { id: string; name: string; about: string; formula: string; kind: Kind; good: 'up' | 'down' }
interface Saved extends Def { uses: string[]; visible: boolean }
type Num = Record<string, number | null>;
interface Values { figures: Def[]; now: Num; before: Num; rows: ({ date: string } & Num)[]; was: ({ date: string } & Num)[] }

/** `{deliveryCosts} / {delivered}` → `Delivery costs / Deliveries`. */
export const readable = (formula: string) => formula.replace(/\{\s*([a-zA-Z]+)\s*\}/g, (_, k: string) => (k in MEASURES ? MEASURES[k as Measure][0] : k));

function useSay() {
  const cur = useSession().branding.currency;
  return (kind: Kind, n: number | null | undefined) => (n === null || n === undefined ? '—' : kind === 'money' ? money(n, cur) : kind === 'percent' ? `${num(Math.round(n * 10) / 10)}%` : num(Math.round(n * 100) / 100));
}

export function OwnFigures({ d, filters }: { d: Overview; filters: Record<string, string> }) {
  const s = useSession();
  const say = useSay();
  const v = useGet<Values>(withQuery('/analytics/figures/values', filters));
  const [chosen, setChosen] = useState<string>();
  const [managing, setManaging] = useState(false);
  const can = s.can('analytics.figures');
  const figs = v.data?.figures ?? [];
  if (!figs.length && !can) return null;
  const pick = figs.find((f) => f.id === chosen) ?? figs[0];
  return (
    <section aria-label="Your figures" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-fg"><Sigma className="h-4 w-4 text-brand" />Your figures</h2>
        {can && <Button variant="secondary" size="sm" icon={figs.length ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />} onClick={() => setManaging(true)}>{figs.length ? 'Manage figures' : 'Make a figure'}</Button>}
      </div>
      {v.error && <Notice>{v.error}</Notice>}
      {!figs.length ? (
        <Panel><EmptyState title="No figures of your own yet">Work out what matters to you from the figures above, such as delivery cost per delivery, or the share of deliveries that were late.</EmptyState></Panel>
      ) : (
        <>
          <StatStrip>
            {figs.slice(0, 8).map((f) => {
              const c = d.comparable ? change(v.data!.now[f.id], v.data!.before[f.id]) : null;
              return <StatCard key={f.id} label={f.name} about={f.about || readable(f.formula)} value={say(f.kind, v.data!.now[f.id])} change={c !== null && Math.abs(c) > 999 ? null : c} goodWhen={f.good} hint={d.comparable ? `was ${say(f.kind, v.data!.before[f.id])}` : undefined} />;
            })}
          </StatStrip>
          {pick && (
            <>
              {figs.length > 1 && <div className="max-w-xs"><ListSelect label="Your figure over time" options={figs.map((f) => ({ id: f.id, label: f.name }))} value={pick.id} onChange={(id) => id && setChosen(id)} /></div>}
              <OwnOverTime d={d} v={v.data!} f={pick} say={say} />
            </>
          )}
        </>
      )}
      {managing && <ManageFigures d={d} filters={filters} onClose={() => setManaging(false)} onChanged={v.reload} />}
    </section>
  );
}

function OwnOverTime({ d, v, f, say }: { d: Overview; v: Values; f: Def; say: ReturnType<typeof useSay> }) {
  const fmt = (n: number) => say(f.kind, n);
  const rows = v.rows.map((r, i) => ({ at: pointName(r.date, d.by), now: r[f.id], was: v.was[i]?.[f.id] ?? null }));
  const some = rows.some((r) => r.now || r.was);
  return (
    <ChartPanel title={f.name} subtitle={readable(f.formula)} table={{ headers: ['From', 'This period', 'Before'], rows: rows.map((r) => [r.at, say(f.kind, r.now), say(f.kind, r.was)]) }}>
      {some ? (
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={rows} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
            <defs><linearGradient id={`own-${f.id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--brand)" stopOpacity={0.3} /><stop offset="100%" stopColor="var(--brand)" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="at" {...axis} minTickGap={24} />
            <YAxis {...axis} width={62} tickFormatter={(n: number) => short(fmt(n))} />
            <Tooltip content={<Tip format={fmt} />} cursor={{ stroke: 'var(--muted)', strokeDasharray: '3 3' }} />
            <Legend iconType="plainline" iconSize={16} wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }} formatter={(x) => <span className="text-muted">{x}</span>} />
            <Area type="monotone" dataKey="was" name="Before" stroke="var(--muted)" strokeWidth={1.5} strokeDasharray="4 4" fill="none" connectNulls isAnimationActive={false} />
            <Area type="monotone" dataKey="now" name="This period" stroke="var(--brand)" strokeWidth={2} fill={`url(#own-${f.id})`} connectNulls isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      ) : <EmptyState title="Nothing to work out in this period">A day where something is divided by nothing is left empty.</EmptyState>}
    </ChartPanel>
  );
}

const BLANK = { name: '', formula: '', kind: 'number' as Kind, good: 'up' as 'up' | 'down', about: '' };

function ManageFigures({ d, filters, onClose, onChanged }: { d: Overview; filters: Record<string, string>; onClose: () => void; onChanged: () => void }) {
  const list = useGet<Saved[]>('/analytics/figures');
  const toast = useToast();
  const [editing, setEditing] = useState<Saved | 'new' | null>(null);
  const remove = async (f: Saved) => {
    if (!confirm(`Remove "${f.name}"? Charts and cards showing it lose it.`)) return;
    try {
      await api(`/analytics/figures/${f.id}`, { method: 'DELETE' });
      toast(`${f.name} removed`);
      list.reload(); onChanged();
    } catch (e) { toast((e as Error).message, 'bad'); }
  };
  if (editing) return <FigureForm d={d} filters={filters} figure={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); onChanged(); }} />;
  return (
    <FormDrawer title="Your figures" onClose={onClose} onSubmit={() => setEditing('new')} submitLabel="Make a figure">
      {list.error && <Notice>{list.error}</Notice>}
      {list.data && !list.data.length && <p className="text-sm text-muted">None yet. Make one from the standard figures.</p>}
      <ul className="divide-y divide-line">
        {list.data?.map((f) => (
          <li key={f.id} className="flex items-start justify-between gap-3 py-3">
            <span className="min-w-0">
              <span className="block font-medium text-fg">{f.name}</span>
              <span className="block break-words text-xs text-muted">{readable(f.formula)}</span>
              {!f.visible && <span className="mt-1 block text-xs text-warn">Hidden from you: it uses a figure you can&apos;t see, or one whose feature is off.</span>}
            </span>
            {f.visible && (
              <span className="flex shrink-0 gap-1">
                <Button variant="ghost" size="sm" icon={<Pencil className="h-4 w-4" />} onClick={() => setEditing(f)} aria-label={`Change ${f.name}`} />
                <Button variant="ghost" size="sm" icon={<Trash2 className="h-4 w-4" />} onClick={() => remove(f)} aria-label={`Remove ${f.name}`} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </FormDrawer>
  );
}

function FigureForm({ d, filters, figure, onClose, onSaved }: { d: Overview; filters: Record<string, string>; figure: Saved | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const say = useSay();
  const [f, setF] = useState(figure ? { name: figure.name, formula: figure.formula, kind: figure.kind, good: figure.good, about: figure.about } : BLANK);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<{ now: number | null; before: number | null } | string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  // Only the figures this person sees now: the API refuses the rest.
  const usable = useMemo(() => NAMES.filter((m) => d.now[m] !== undefined), [d]);

  useEffect(() => {
    if (!f.formula.trim()) return;
    const t = setTimeout(() => {
      api<{ now: number | null; before: number | null }>(withQuery('/analytics/figures/preview', filters), { method: 'POST', body: { formula: f.formula } }).then(setPreview, (e) => setPreview((e as Error).message));
    }, 400);
    return () => clearTimeout(t);
  }, [f.formula, filters]);

  const insert = (text: string) => {
    const el = box.current, at = el?.selectionStart ?? f.formula.length, end = el?.selectionEnd ?? at;
    const next = f.formula.slice(0, at) + text + f.formula.slice(end);
    setF({ ...f, formula: next });
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + text.length, at + text.length); });
  };

  const save = async () => {
    setBusy(true); setError('');
    try {
      await api(figure ? `/analytics/figures/${figure.id}` : '/analytics/figures', { method: figure ? 'PATCH' : 'POST', body: f });
      toast(figure ? `${f.name} saved` : `${f.name} made`);
      onSaved();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <FormDrawer title={figure ? `Change ${figure.name}` : 'Make a figure'} onClose={onClose} onSubmit={save} busy={busy} error={error} dirty submitLabel={figure ? 'Save' : 'Make it'}>
      <Input label="Name" required maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Cost per delivery" />
      <div className="space-y-2">
        <Textarea ref={box} label="Formula" required rows={3} maxLength={300} value={f.formula} onChange={(e) => setF({ ...f, formula: e.target.value })} placeholder="{deliveryCosts} / {delivered}" help="Tap a figure to put it in, then + − × ÷ and numbers. Brackets work." />
        <div className="flex flex-wrap gap-1.5">
          {['+', '-', '*', '/', '(', ')', '100'].map((o) => (
            <button key={o} type="button" onClick={() => insert(o === '100' ? ' 100' : ` ${o} `)} className="rounded-ctl border border-edge bg-surface px-2.5 py-1 font-mono text-sm hover:bg-surface-2">{o === '*' ? '×' : o === '/' ? '÷' : o === '-' ? '−' : o}</button>
          ))}
        </div>
        <div role="group" aria-label="Figures you can use" className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
          {usable.map((m) => (
            <button key={m} type="button" onClick={() => insert(`{${m}}`)} className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-xs text-fg hover:border-brand">{MEASURES[m][0]}</button>
          ))}
        </div>
        {f.formula && <p className="text-xs text-muted">Reads as: <span className="text-fg">{readable(f.formula)}</span></p>}
        {!f.formula.trim() ? null : typeof preview === 'string' ? <Notice tone="warn">{preview}</Notice> : preview && (
          <p className="rounded-ctl bg-surface-2 px-3 py-2 text-sm">In this period: <span className="font-semibold">{say(f.kind, preview.now)}</span>{d.comparable && <span className="text-muted"> · before: {say(f.kind, preview.before)}</span>}</p>
        )}
      </div>
      <Select label="Show it as" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Kind })}>
        <option value="number">A number</option>
        <option value="money">Money</option>
        <option value="percent">A percentage (multiply by 100 in the formula)</option>
      </Select>
      <Select label="A rise is" value={f.good} onChange={(e) => setF({ ...f, good: e.target.value as 'up' | 'down' })}>
        <option value="up">Good news</option>
        <option value="down">Bad news</option>
      </Select>
      <Input label="What it means (optional)" maxLength={300} value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} placeholder="What one delivery costs us on average" />
    </FormDrawer>
  );
}
