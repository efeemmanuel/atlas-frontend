/** Write a process, or ask for a change to one. Steps open one at a time, and move by dragging or with the arrows. */
'use client';
import { ArrowDown, ArrowUp, ChevronDown, ClipboardCheck, Eye, GripVertical, Plus, Trash2, UserCheck, Zap } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, Checkbox, FormPage, FormSection, Input, Notice, Panel, Select, Textarea, Track, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { FullProcess, GOODS_TEXT, GoodsKind, Moment, MOMENT_TEXT, Options, span, StepDef, Version } from './types';

const UNITS = { minutes: 1, hours: 60, days: 1440 } as const;
type Unit = keyof typeof UNITS;
interface Draft { key: number; name: string; help: string; time: string; unit: Unit; doneWhen: Moment | ''; needsCheck: boolean; shared: boolean; goods: GoodsKind | '' }

let last = 0;
const blank = (): Draft => ({ key: ++last, name: '', help: '', time: '', unit: 'hours', doneWhen: '', needsCheck: false, shared: false, goods: '' });
const toDraft = (s: StepDef): Draft => {
  const unit: Unit = !s.minutes ? 'hours' : s.minutes % 1440 === 0 ? 'days' : s.minutes % 60 === 0 ? 'hours' : 'minutes';
  return { key: ++last, name: s.name, help: s.help ?? '', time: s.minutes ? String(s.minutes / UNITS[unit]) : '', unit, doneWhen: s.doneWhen ?? '', needsCheck: s.needsCheck, shared: s.shared, goods: s.goods ?? '' };
};
const minutesOf = (d: Draft) => (Number(d.time) > 0 ? Math.max(1, Math.round(Number(d.time) * UNITS[d.unit])) : null);

export interface StartingPoint { name: string; description: string | null; steps: StepDef[] }

export function ProcessForm({ process, from, options, onClose, onSaved }: { process?: FullProcess; from: StartingPoint | null; options: Options; onClose: () => void; onSaved: (p: FullProcess) => void }) {
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const [first] = useState(() => (from?.steps.length ? from.steps.map(toDraft) : [blank()]));
  const { f, set, bind, dirty } = useForm({ name: from?.name ?? '', description: from?.description ?? '', note: '', steps: first });
  const [open, setOpen] = useState<number | null>(from?.steps.length ? null : first[0].key);
  const second = useSession().branding.approvals === 'all';
  const [dragged, setDragged] = useState<number | null>(null);
  const change = (key: number, c: Partial<Draft>) => set({ steps: f.steps.map((s) => (s.key === key ? { ...s, ...c } : s)) });
  const move = (at: number, to: number) => {
    if (to < 0 || to >= f.steps.length || at === to) return;
    const steps = [...f.steps];
    steps.splice(to, 0, ...steps.splice(at, 1));
    set({ steps });
  };
  const add = () => {
    const s = blank();
    set({ steps: [...f.steps, s] });
    setOpen(s.key);
  };

  const save = () => {
    const unnamed = f.steps.find((s) => s.name.trim().length < 2);
    if (unnamed) {
      setOpen(unnamed.key);
      setError('Give every step a name.');
      return;
    }
    run(async () => {
      const body = {
        name: f.name.trim(), description: text(f.description), note: text(f.note),
        steps: f.steps.map((s) => ({ name: s.name.trim(), help: text(s.help), minutes: minutesOf(s), goods: s.goods || null, doneWhen: s.goods ? null : s.doneWhen || null, needsCheck: !s.goods && s.needsCheck, shared: s.shared })),
      };
      const p = await api<FullProcess>(process ? `/processes/${process.id}/versions` : '/processes', { method: 'POST', body });
      toast(!p.versions.some((v) => v.status === 'waiting') ? 'Saved. New processes follow it from now on.' : p.mayDecide ? 'Saved. Approve it to start using it.' : 'Saved. Somebody else must approve it before it is used.');
      onSaved(p);
    });
  };

  const total = f.steps.reduce((t, s) => t + (minutesOf(s) ?? 0), 0);
  const back = process ? { href: `/processes/${process.id}`, label: process.name } : { href: '/processes', label: 'Templates' };
  return (
    <FormPage
      back={back}
      title={process ? `Change ${process.name}` : 'New template'}
      submitLabel={process && second ? 'Send for approval' : 'Save template'}
      onClose={onClose}
      onSubmit={save}
      busy={busy}
      error={error}
      dirty={dirty || (!process && !!from)}
      summary={
        <Panel title="How it goes">
          <Track label="Steps so far" items={f.steps.map((s) => ({ id: String(s.key), title: s.name || 'New step', state: 'waiting', children: minutesOf(s) && <p className="text-xs text-muted">{span(minutesOf(s)!)}</p> }))} />
          {total > 0 && <p className="mt-4 border-t border-line pt-4 text-sm text-muted">In all, about <span className="font-semibold text-fg">{span(total)}</span></p>}
        </Panel>
      }
    >
      {process && <Notice tone="info">The template in use stays as it is until somebody approves your change. Processes already open keep the old steps.</Notice>}
      <FormSection title="What it is">
        <Input label="Name" required minLength={2} maxLength={120} placeholder="Order to delivery" {...bind('name')} />
        <Textarea label="Description" rows={2} maxLength={500} {...bind('description')} />
      </FormSection>
      <FormSection title="Steps" hint="In the order they happen.">
        <ol className="space-y-2">
          {f.steps.map((s, i) => (
            <li
              key={s.key}
              onDragOver={(e) => { if (dragged !== null) e.preventDefault(); }}
              onDrop={() => { if (dragged !== null) move(f.steps.findIndex((x) => x.key === dragged), i); setDragged(null); }}
              className={`rounded-ctl border bg-surface transition ${dragged === s.key ? 'border-brand opacity-60' : 'border-line'}`}
            >
              <div draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; setDragged(s.key); }} onDragEnd={() => setDragged(null)} className="flex items-center gap-1 p-2">
                <GripVertical aria-hidden className="hidden h-4 w-4 shrink-0 cursor-grab text-muted sm:block" />
                <button type="button" aria-expanded={open === s.key} onClick={() => setOpen(open === s.key ? null : s.key)} className="flex min-w-0 flex-1 items-center gap-2 rounded-ctl px-1.5 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  <span className="w-5 shrink-0 text-center text-xs font-semibold text-muted">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-fg">{s.name || 'New step'}</span>
                    <span className="flex flex-wrap gap-x-3 text-xs text-muted">
                      {minutesOf(s) && <span>{span(minutesOf(s)!)}</span>}
                      {s.goods && <span className="inline-flex items-center gap-1"><ClipboardCheck aria-hidden className="h-3 w-3" />Counted and approved</span>}
                      {!s.goods && s.doneWhen && <span className="inline-flex items-center gap-1"><Zap aria-hidden className="h-3 w-3" />By itself</span>}
                      {!s.goods && s.needsCheck && <span className="inline-flex items-center gap-1"><UserCheck aria-hidden className="h-3 w-3" />Checked</span>}
                      {s.shared && <span className="inline-flex items-center gap-1"><Eye aria-hidden className="h-3 w-3" />Customer sees it</span>}
                    </span>
                  </span>
                  <ChevronDown aria-hidden className={`h-4 w-4 shrink-0 text-muted transition ${open === s.key ? 'rotate-180' : ''}`} />
                </button>
                <Button size="icon" variant="ghost" aria-label={`Move step ${i + 1} up`} disabled={i === 0} icon={<ArrowUp className="h-4 w-4" />} onClick={() => move(i, i - 1)} />
                <Button size="icon" variant="ghost" aria-label={`Move step ${i + 1} down`} disabled={i === f.steps.length - 1} icon={<ArrowDown className="h-4 w-4" />} onClick={() => move(i, i + 1)} />
                <Button size="icon" variant="ghost" aria-label={`Remove step ${i + 1}`} disabled={f.steps.length === 1} icon={<Trash2 className="h-4 w-4" />} onClick={() => set({ steps: f.steps.filter((x) => x.key !== s.key) })} />
              </div>
              {open === s.key && (
                <div className="space-y-4 border-t border-line p-4">
                  <Input label="Step name" maxLength={100} placeholder="Pick and pack" value={s.name} onChange={(e) => change(s.key, { name: e.target.value })} />
                  {options.goods.length > 0 && (
                    <Select label="Goods at this step" value={s.goods} onChange={(e) => change(s.key, { goods: e.target.value as GoodsKind | '' })} help={s.goods ? 'One person counts, without being told how many there should be. Somebody else approves, and then the next step opens.' : undefined}>
                      <option value="">Nothing is counted</option>
                      {options.goods.map((g) => <option key={g.key} value={g.key}>{GOODS_TEXT[g.key]}</option>)}
                    </Select>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid grid-cols-2 items-end gap-2">
                      <Input label="How long" type="number" min={0} step="any" value={s.time} onChange={(e) => change(s.key, { time: e.target.value })} />
                      <Select aria-label="Unit of time" value={s.unit} onChange={(e) => change(s.key, { unit: e.target.value as Unit })}><option value="minutes">Minutes</option><option value="hours">Hours</option><option value="days">Days</option></Select>
                    </div>
                    {!s.goods && <Select label="Finished" value={s.doneWhen} onChange={(e) => change(s.key, { doneWhen: e.target.value as Moment | '' })}>
                      <option value="">When somebody says so</option>
                      {options.moments.length > 0 && <optgroup label="By itself">{options.moments.map((m) => <option key={m.key} value={m.key}>{MOMENT_TEXT[m.key].replace(/^w/, 'W')}</option>)}</optgroup>}
                    </Select>}
                  </div>
                  <Textarea label="What to do" rows={2} maxLength={500} value={s.help} onChange={(e) => change(s.key, { help: e.target.value })} />
                  {!s.goods && second && <Checkbox label="A second person checks it" help="The step waits until somebody else agrees it is done." checked={s.needsCheck} onChange={(e) => change(s.key, { needsCheck: e.target.checked })} />}
                  <Checkbox label="The customer can see it" help="On the page you share with them." checked={s.shared} onChange={(e) => change(s.key, { shared: e.target.checked })} />
                </div>
              )}
            </li>
          ))}
        </ol>
        {f.steps.length < 30 && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={add}>Add step</Button>}
      </FormSection>
      <Textarea label={process ? 'What changes, and why' : second ? 'Note for the person who approves it' : 'Note'} rows={2} maxLength={500} {...bind('note')} />
    </FormPage>
  );
}

/** The steps of a version, read only. */
export function StepsRead({ version, times = [] }: { version: Version; times?: FullProcess['times'] }) {
  const second = useSession().branding.approvals === 'all';
  return (
    <Track
      label={`Steps of version ${version.version}`}
      items={version.steps.map((s, i) => {
        const real = times.find((t) => t.position === i);
        return {
          id: String(i), title: s.name, state: 'plain' as const,
          children: (
            <div className="space-y-1.5">
              {s.help && <p className="text-sm text-muted">{s.help}</p>}
              <p className="text-xs text-muted">{s.goods ? `${GOODS_TEXT[s.goods]}${second ? '. Somebody else approves' : ''}` : `Finished ${s.doneWhen ? `by itself ${MOMENT_TEXT[s.doneWhen]}` : 'when somebody says so'}`}.</p>
              <div className="flex flex-wrap gap-1.5">
                {s.minutes && <Badge dot={false}>{span(s.minutes)}</Badge>}
                {real && <Badge dot={false} tone={s.minutes && real.minutes > s.minutes ? 'warn' : 'ok'}>Really takes {span(real.minutes)}</Badge>}
                {s.needsCheck && <Badge dot={false} tone="info">Checked by a second person</Badge>}
                {s.shared && <Badge dot={false} tone="info">Customer sees it</Badge>}
              </div>
            </div>
          ),
        };
      })}
    />
  );
}
