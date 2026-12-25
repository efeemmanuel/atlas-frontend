/** On a shipment: the papers of the load. Its waybill, border papers, who counted what, and the checkpoints on its way. */
'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Small } from '@/components/trips/forms';
import { Row } from '@/components/trips/trip-panel';
import { Badge, Notice, Panel, Skeleton, Track, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { exactMoney, num, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { CountForm, PointsForm, WaybillForm } from './forms';
import { At, Counts, Item, KINDS, Load, Point } from './types';

export function LoadPanel({ shipmentId, status, driver }: { shipmentId: string; status: string; driver: string | null }) {
  const s = useSession();
  const toast = useToast();
  const router = useRouter();
  const url = `/shipments/${shipmentId}/waybill`;
  const { data: x, set, error } = useGet<Load>(url);
  const [open, setOpen] = useState<'waybill' | 'points' | At | null>(null);
  const saving = useSave();
  if (error) return <Panel title="Load"><Notice>{error}</Notice></Panel>;
  if (!x) return <Panel title="Load"><Skeleton className="h-24 w-full" /></Panel>;

  const { waybill: w, you, counting: c, checkpoints } = x;
  const at = (d: string) => when(d, s.branding.timezone);
  const done = (said: string) => (now: Load) => { set(now); setOpen(null); toast(said); };
  const tick = (name: string) => saving.run(async () => { set(await api<Load>(url, { method: 'PUT', body: { papers: w!.papers.map((p) => (p.name === name ? { ...p, onBoard: !p.onBoard } : p)) } })); });
  const pass = (p: Point) => saving.run(async () => { set(await api<Load>(`${url}/checkpoints/${p.id}`, { method: 'POST', body: { passed: !p.passedAt } })); toast(p.passedAt ? `${p.name} is open again.` : `${p.name} passed.`); });
  const missing = w?.papers.filter((p) => !p.onBoard).length ?? 0;
  const nextOne = checkpoints.find((p) => !p.passedAt)?.id;
  const gone = !['draft', 'assigned', 'ready'].includes(status);
  if (!w && !c && !checkpoints.length && !you.edit) return null;

  return (
    <Panel title="Load">
      <div className="space-y-4">
        {saving.error && <Notice>{saving.error}</Notice>}
        <Row title="Waybill" badge={w && <Badge tone="ok">{w.number}</Badge>} actions={<>{you.edit && <Small variant={w ? 'secondary' : 'primary'} onClick={() => setOpen('waybill')}>{w ? 'Change' : 'Make the waybill'}</Small>}{w && <Small onClick={() => router.push(`/shipments/${shipmentId}/waybill`)}>Open and print</Small>}</>}>
          {w ? [w.weightKg !== null && `${num(w.weightKg)} kg`, w.declaredValue !== null && `worth ${exactMoney(w.declaredValue, s.branding.currency)}`, w.note].filter(Boolean).join(' · ') || 'Add what it weighs and what it is worth.' : 'The paper the driver shows on the road. Without one, Atlas makes it when the load leaves.'}
        </Row>
        {w && w.papers.length > 0 && (
          <Row title={w.crossesBorder ? 'Border papers' : 'Papers'} badge={missing ? <Badge tone={gone ? 'neutral' : 'warn'}>{missing} not on board</Badge> : <Badge tone="ok">All on board</Badge>}>
            <ul className="mt-1 space-y-1.5">
              {w.papers.map((p) => (
                <li key={p.name}>
                  <label className="flex items-center gap-2 text-fg"><input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={p.onBoard} disabled={!you.edit || saving.busy} onChange={() => tick(p.name)} />{p.name}{p.number && <span className="text-muted">{p.number}</span>}</label>
                </li>
              ))}
            </ul>
          </Row>
        )}
        {c && (['loading', 'unloading'] as const).filter((k) => k === 'loading' || gone).map((k) => (
          <Row key={k} title={k === 'loading' ? 'Counted when loaded' : 'Counted when it came off'} badge={<CountBadge counts={c[k]} at={k} ended={status === 'delivered'} items={c.items} />}
            actions={you.count === k && !(k === 'loading' && c.loading.state === 'agreed') && <Small variant="primary" onClick={() => setOpen(k)}>{c[k].people.some((p) => p.mine) ? 'Count again' : 'Count it'}</Small>}>
            <CountedBy counts={c[k]} items={c.items} driver={driver} at={at} what={k} />
          </Row>
        ))}
        <Row title="Checkpoints" badge={checkpoints.length > 0 && <Badge tone="neutral">{checkpoints.filter((p) => p.passedAt).length} of {checkpoints.length} passed</Badge>} actions={you.edit && <Small onClick={() => setOpen('points')}>{checkpoints.length ? 'Change' : 'Add checkpoints'}</Small>}>
          {!checkpoints.length && 'Towns, weighbridges and borders on its way, and when it passed them.'}
        </Row>
        {checkpoints.length > 0 && (
          <Track label="Checkpoints" items={checkpoints.map((p) => ({
            id: p.id, title: <>{p.name}{p.kind !== 'town' && <span className="font-normal text-muted"> · {KINDS[p.kind]}</span>}</>, state: p.passedAt ? 'done' : gone && p.id === nextOne && status !== 'delivered' ? 'active' : 'waiting',
            children: (
              <div className="mt-0.5 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
                <span>{p.passedAt ? `${at(p.passedAt)}, ${p.passedHow === 'phone' ? 'seen by its position' : p.passedHow === 'driver' ? `ticked by ${driver ?? 'the driver'}` : `ticked by ${p.passedBy ?? 'the office'}`}${p.note ? `. "${p.note}"` : ''}` : p.latitude !== null ? 'Ticks itself when the truck gets there.' : 'The driver or the office ticks it.'}</span>
                {you.pass && <Small variant={p.passedAt ? 'ghost' : 'secondary'} onClick={() => pass(p)}>{p.passedAt ? 'Not passed' : 'Passed'}</Small>}
              </div>
            ),
          }))} />
        )}
      </div>
      {open === 'waybill' && <WaybillForm url={url} load={x} currency={s.branding.currency} onClose={() => setOpen(null)} onDone={done('Waybill saved.')} />}
      {open === 'points' && <PointsForm url={`${url}/checkpoints`} load={x} onClose={() => setOpen(null)} onDone={done('Checkpoints saved.')} />}
      {(open === 'loading' || open === 'unloading') && <CountForm<Load> url={`${url}/counts`} at={open} items={c!.items} again={c![open].state === 'differ'} onClose={() => setOpen(null)} onDone={(now) => done(now.counting?.[open].state === 'agreed' ? 'Both counts are the same.' : now.counting?.[open].state === 'differ' ? 'Saved. The two counts are not the same.' : 'Your count is saved.')(now)} />}
    </Panel>
  );
}

function CountBadge({ counts: c, at, ended, items }: { counts: Counts; at: At; ended: boolean; items: Item[] }) {
  const last = c.people.at(-1)?.lines;
  if (at === 'unloading' && ended && last?.some((l) => l.quantity !== items.find((i) => i.lineId === l.lineId)?.received)) return <Badge tone="bad">The receiver counted differently</Badge>;
  if (at === 'unloading') return c.people.length ? <Badge tone={ended ? 'ok' : 'warn'}>{ended ? 'The receiver counted the same' : 'The receiver counts next'}</Badge> : <Badge tone="neutral">Not yet</Badge>;
  return { none: <Badge tone="neutral">Not yet</Badge>, one: <Badge tone="warn">One more person</Badge>, differ: <Badge tone="bad">Not the same</Badge>, agreed: <Badge tone="ok">Both the same</Badge> }[c.state];
}

function CountedBy({ counts: c, items, driver, at, what }: { counts: Counts; items: Item[]; driver: string | null; at: (d: string) => string; what: At }) {
  if (!c.people.length) return what === 'loading' ? <>Two people count: somebody from the office and the driver, or two from the office. It can&apos;t leave before both are the same.</> : <>The driver or the office counts first, then the receiver.</>;
  const words = (lines: { lineId: string; quantity: number }[]) => lines.map((l) => `${num(l.quantity)} ${items.find((i) => i.lineId === l.lineId)?.name ?? ''}`).join(', ');
  return (
    <ul className="space-y-0.5">
      {c.people.map((p, i) => <li key={i}>{p.driver ? (driver ?? 'The driver') : (p.name ?? 'Somebody from Atlas')}, {at(p.at)}: {p.lines ? <span className="text-fg">{words(p.lines)}</span> : 'hidden until both counts are the same'}{p.note && `. "${p.note}"`}</li>)}
      {what === 'unloading' && items.some((i) => i.received !== null) && <li>The receiver: <span className="text-fg">{words(items.map((i) => ({ lineId: i.lineId, quantity: i.received ?? 0 })))}</span></li>}
    </ul>
  );
}
