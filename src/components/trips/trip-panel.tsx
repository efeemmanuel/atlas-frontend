/** On a shipment: its trip as one flow. Before it leaves (safety check, seal, money), on the road (receipts, waiting), and back (what is left, fuel, what it earned). */
'use client';
import { ReactNode, useEffect, useState } from 'react';
import { useGet } from '@/components/platform/types';
import { About, Badge, Fact, Facts, FormDialog, Input, Notice, Panel, PrivatePhoto, Skeleton, Textarea, Track, TrackItem, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { exactMoney, num, when } from '@/lib/format';
import { text, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { CheckForm, OdometerForm, ReceiptForm, SealForm, Small } from './forms';
import { ReturnLoads } from './return-loads';
import { CostKind, Fuel, isFuel, MoneyEntry, span, Trip } from './types';

type Open = 'check' | 'release' | 'seal' | 'start' | 'end' | 'given' | 'back' | 'receipt' | 'price' | { act: 'count' | 'refuse' | 'undo'; entry: MoneyEntry } | null;

export function TripPanel({ shipmentId, own, cancelled, onChanged }: { shipmentId: string; own: boolean; cancelled: boolean; onChanged: () => void }) {
  const s = useSession();
  const toast = useToast();
  const path = `/shipments/${shipmentId}/trip`;
  const { data: t, set, error } = useGet<Trip>(path);
  const [open, setOpen] = useState<Open>(null);
  if (error) return <Panel title="Trip"><Notice>{error}</Notice></Panel>;
  if (!t) return <Panel title="Trip"><Skeleton className="h-32 w-full" /></Panel>;

  const cash = (n: number) => exactMoney(n, t.currency);
  const at = (d: string) => when(d, s.branding.timezone);
  const close = () => setOpen(null);
  const done = (trip: Trip, said: string) => { set(trip); close(); toast(said); onChanged(); };
  const form = { path, onClose: close, onDone: done };
  const { you, check, seals, money, fuel, waiting, result } = t;
  const last = check?.last, sealed = seals?.list.filter((x) => !x.openedAt).at(-1);
  const failed = !!last && !last.passed && !last.releasedAt;

  const before = (check || seals || you.price || t.charge !== null || (t.before && you.money)) && (
    <div className="mt-2 space-y-3">
      {check && (
        <Row title="Safety check" badge={!last ? <Badge tone="neutral">Not done</Badge> : last.passed ? <Badge tone="ok">All right</Badge> : last.releasedAt ? <Badge tone="warn">Let go</Badge> : <Badge tone="bad">Failed</Badge>}
          actions={<>{you.check && <Small variant={last?.passed ? 'secondary' : 'primary'} onClick={() => setOpen('check')}>{last ? 'Check again' : 'Do the check'}</Small>}{you.release && <Small onClick={() => setOpen('release')}>Let it go anyway</Small>}</>}>
          {last ? <>{last.byName ?? t.driver ?? 'The driver'}, {at(last.at)}{last.shipmentId !== shipmentId && ', for another load of this vehicle'}.{!last.passed && ` Not right: ${last.items.filter((i) => !i.ok).map((i) => i.name.toLowerCase()).join(', ')}.`}{last.note && ` "${last.note}"`}{last.releasedAt && ` ${last.releasedName ?? 'Somebody from Atlas'} let it go: "${last.releasedNote}"`}</> : t.before ? 'The driver does it on their link. It can’t leave without it.' : 'Nobody did it.'}
        </Row>
      )}
      {seals && (
        <Row title="Seal" badge={sealed ? <Badge tone="ok">{sealed.number}</Badge> : !seals.list.length && <Badge tone="neutral">Not sealed</Badge>} actions={you.seal && <Small onClick={() => setOpen('seal')}>{seals.list.length ? 'Seal again' : 'Add the seal'}</Small>}>
          {seals.list.map((x) => (
            <span key={x.id} className="mt-1 flex items-center gap-3">
              {x.photoId && <span className="block w-14 shrink-0"><PrivatePhoto path={`${path}/photos/${x.photoId}`} label={`Seal ${x.number}`} /></span>}
              <span>{x.number}, put on by {x.byName ?? t.driver ?? 'the driver'}, {at(x.at)}.{x.openedAt && (x.whole ? ` Whole when it was opened, ${at(x.openedAt)}.` : <span className="font-medium text-bad"> {x.foundNumber ? `Another number was found: ${x.foundNumber}` : 'Broken or gone'}, {at(x.openedAt)}.</span>)}</span>
            </span>
          ))}
          {!seals.list.length && t.before && 'The driver adds its number and a photo. It can’t leave without it.'}
        </Row>
      )}
      {((you.price && s.moduleOn('fleet')) || t.charge !== null) && <Row title="Price of the delivery" actions={you.price && <Small onClick={() => setOpen('price')}>{t.charge === null ? 'Add the price' : 'Change'}</Small>}>{t.charge === null ? 'Without it, Atlas can’t say what the trip earned.' : <span className="font-medium text-fg">{cash(t.charge)}</span>}</Row>}
      {t.before && you.money && !money?.entries.length && <Row title="Money for the road" actions={<Small onClick={() => setOpen('given')}>Give money</Small>}>Fuel, tolls and what else the driver has to pay.</Row>}
    </div>
  );

  const road = !!(money && (money.entries.length || (t.left && you.money))) || !!waiting?.stops.length;
  const during = road && (
    <div className="mt-2 space-y-3">
      {money && (money.entries.length > 0 || you.money) && (
        <div className="space-y-3">
          {money.entries.length > 0 && (
            <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {([['Given', money.given], ['Receipts counted', money.spent], ['To check', money.waiting], ['Brought back', money.back]] as const).filter(([, n]) => n).map(([k, n]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-medium tabular-nums text-fg">{cash(n)}</dd></div>)}
              <div><dt className="text-xs text-muted">{money.left < 0 ? 'Paid by the driver themselves' : 'Still with the driver'}</dt><dd className={`font-medium tabular-nums ${money.left && t.ended ? 'text-warn' : 'text-fg'}`}>{cash(Math.abs(money.left))}</dd></div>
            </dl>
          )}
          <ul className="divide-y divide-line">{money.entries.map((e) => <Entry key={e.id} e={e} driver={t.driver} path={path} cash={cash} at={at} may={you.money} own={you.own} onAct={(act) => setOpen({ act, entry: e })} />)}</ul>
          {you.money && <div className="flex flex-wrap gap-2"><Small onClick={() => setOpen('given')}>Give money</Small><Small onClick={() => setOpen('receipt')}>Add a receipt</Small>{money.left > 0 && <Small onClick={() => setOpen('back')}>Money came back</Small>}</div>}
        </div>
      )}
      {!!waiting?.stops.length && (
        <Row title="Waiting at the customer" badge={waiting.over > 0 && <Badge tone="warn">{span(waiting.over)} over</Badge>} actions={you.price && waiting.suggested !== null && waiting.charged === null && <Small onClick={() => setOpen('price')}>Charge it</Small>}>
          {span(waiting.minutes)}, of which {span(waiting.free)} is free.{waiting.charged !== null ? ` ${cash(waiting.charged)} is charged for it.` : waiting.suggested !== null ? ` At ${cash(waiting.price!)} an hour that is ${cash(waiting.suggested)}.` : ''}
        </Row>
      )}
    </div>
  );

  const back = (fuel || (result && !t.before) || (own && t.left)) && (
    <div className="mt-2 space-y-3">
      {fuel && (fuel.litres !== null || fuel.km !== null || you.read) && (
        <Row title="Fuel" badge={fuel.verdict === 'high' ? <Badge tone="warn">More than needed</Badge> : fuel.verdict === 'fine' && <Badge tone="ok">Fits the distance</Badge>}
          actions={you.read && <>{fuel.start === null && <Small onClick={() => setOpen('start')}>Km when it left</Small>}<Small onClick={() => setOpen('end')}>{fuel.end === null ? 'Km when back' : 'Change km'}</Small></>}>
          {fuelWords(fuel)}
        </Row>
      )}
      {result && !t.before && (
        <Facts>
          <Fact label={t.shipments > 1 ? `Charged for ${t.shipments} deliveries` : 'Charged'}>{result.earned === null ? '—' : cash(result.earned)}</Fact>
          <Fact label="Costs">{cash(result.cost)}</Fact>
          <Fact label={t.ended && !money?.waiting ? 'Earned' : 'Earned so far'}>{result.profit === null ? <span className="font-normal text-muted">{result.unpriced === 1 && t.shipments === 1 ? 'Add what the customer pays to see it.' : `${num(result.unpriced)} deliveries have no price yet.`}</span> : <span className={result.profit < 0 ? 'text-bad' : 'text-ok'}>{cash(result.profit)} <About text="What the customer pays for bringing it and for waiting, less the delivery costs written down so far. Receipts that still wait and servicing of the vehicle are not in it." /></span>}</Fact>
        </Facts>
      )}
      {own && t.left && s.can('shipments.assign') && !t.onRoute && <ReturnLoads shipmentId={shipmentId} />}
    </div>
  );

  // A cancelled trip never left: show only what was written down for it.
  if (cancelled && !last && !seals?.list.length && !money?.entries.length) return null;
  const items: TrackItem[] = cancelled ? [
    ...(last || seals?.list.length ? [{ id: 'before', title: 'Before it leaves', state: 'waiting' as const, children: before || null }] : []),
    ...(money?.entries.length ? [{ id: 'road', title: 'Money', state: 'waiting' as const, children: during || null }] : []),
  ] : [
    ...(before ? [{ id: 'before', title: 'Before it leaves', state: t.before ? (failed ? 'bad' as const : 'active' as const) : 'done' as const, children: before }] : []),
    ...(during || !t.before ? [{ id: 'road', title: 'On the road', state: t.before ? 'waiting' as const : t.ended ? 'done' as const : 'active' as const, children: during || null }] : []),
    ...(back ? [{ id: 'back', title: 'Back', state: t.ended ? 'active' as const : 'waiting' as const, children: back }] : []),
  ];
  // Nothing of this is used here: no empty panel.
  if (!before && !during && !back) return null;

  return (
    <Panel title="Trip" action={t.shipments > 1 && <span className="text-xs text-muted">One route, {t.shipments} deliveries</span>}>
      <Track label="The trip" items={items} />
      {open === 'check' && <CheckForm<Trip> {...form} items={check!.items} odometer={own} />}
      {open === 'seal' && <SealForm<Trip> {...form} />}
      {(open === 'start' || open === 'end') && <OdometerForm<Trip> {...form} kind={open} from={fuel?.start ?? null} />}
      {open === 'receipt' && <OfficeReceipt {...form} currency={t.currency} />}
      {(open === 'given' || open === 'back') && <Amount {...form} kind={open} currency={t.currency} left={money?.left ?? 0} driver={t.driver} />}
      {open === 'price' && <Price {...form} trip={t} />}
      {open === 'release' && <Why title="Let it go although the check failed?" help="The owners are told, with your name and your reason." submit="Let it go" send={(note) => api<Trip>(`${path}/release`, { method: 'POST', body: { note } })} onClose={close} onDone={(x) => done(x, 'It may leave. The owners were told.')} />}
      {open && typeof open === 'object' && open.act === 'count' && <Count entry={open.entry} path={path} cash={cash} onClose={close} onDone={(x) => done(x, 'Receipt counted. It is in the delivery costs.')} />}
      {open && typeof open === 'object' && open.act === 'refuse' && <Why title={`Refuse ${cash(open.entry.amount)}?`} help="The driver sees your reason and can send a better one." submit="Refuse" danger send={(note) => api<Trip>(`${path}/money/${open.entry.id}/decide`, { method: 'POST', body: { ok: false, note } })} onClose={close} onDone={(x) => done(x, 'Receipt refused.')} />}
      {open && typeof open === 'object' && open.act === 'undo' && <Why title={`Undo ${cash(open.entry.amount)}?`} help={open.entry.kind === 'spent' ? 'It stays on record, and the delivery cost is taken back.' : 'It stays on record. The owners are told.'} submit="Undo" danger send={(note) => api<Trip>(`${path}/money/${open.entry.id}/undo`, { method: 'POST', body: { note } })} onClose={close} onDone={(x) => done(x, 'Undone.')} />}
    </Panel>
  );
}

export function Row({ title, badge, actions, children }: { title: string; badge?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 text-sm">
      <div className="min-w-0 flex-1 basis-56"><p className="flex flex-wrap items-center gap-2 font-medium text-fg">{title}{badge}</p><div className="mt-0.5 text-muted">{children}</div></div>
      <div className="flex flex-wrap gap-2 empty:hidden">{actions}</div>
    </div>
  );
}

const KIND = { given: 'Money given', spent: 'Receipt', back: 'Money brought back' };
function Entry({ e, driver, path, cash, at, may, own, onAct }: { e: MoneyEntry; driver: string | null; path: string; cash: (n: number) => string; at: (d: string) => string; may: boolean; own: boolean; onAct: (act: 'count' | 'refuse' | 'undo') => void }) {
  const gone = e.status === 'undone' || e.status === 'refused', waits = e.kind === 'spent' && e.status === 'waiting';
  const badge = e.status === 'undone' ? <Badge tone="neutral">Undone</Badge> : e.status === 'refused' ? <Badge tone="bad">Refused</Badge> : e.status === 'waiting' ? <Badge tone="warn">{e.kind === 'given' ? 'Driver hasn’t confirmed it' : 'To check'}</Badge> : null;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 text-sm">
      {e.photoId && <span className="w-12 shrink-0"><PrivatePhoto path={`${path}/photos/${e.photoId}`} label={`Receipt of ${cash(e.amount)}`} /></span>}
      <span className="min-w-0 flex-1 basis-40 text-fg">
        <span className="flex flex-wrap items-center gap-2 font-medium">{e.type ?? KIND[e.kind]}{e.litres !== null && ` · ${num(e.litres)} litres`}{badge}</span>
        <span className="block text-xs text-muted">{[e.byUser ? e.byName : (driver ?? 'The driver'), at(e.at), e.note, e.decidedNote && `"${e.decidedNote}"${e.decidedName ? `, ${e.decidedName}` : ''}`].filter(Boolean).join(' · ')}</span>
      </span>
      <span className={`tabular-nums ${gone ? 'text-muted line-through' : 'text-fg'}`}>{e.kind === 'given' ? '' : '− '}{cash(e.amount)}</span>
      {may && !gone && (
        <span className="flex gap-1.5">
          {waits && (e.mine && !own ? <span className="text-xs text-muted">Somebody else checks it</span> : <><Small onClick={() => onAct('count')}>Count</Small><Small variant="ghost" onClick={() => onAct('refuse')}>Refuse</Small></>)}
          {!waits && <Small variant="ghost" onClick={() => onAct('undo')}>Undo</Small>}
        </span>
      )}
    </li>
  );
}

const FROM = { odometer: 'by the odometer', route: 'planned for the route', positions: 'by the positions on the road' };
function fuelWords(f: Fuel) {
  const known = [f.litres !== null && `${num(f.litres)} litres bought`, f.km !== null && `${num(f.km)} km ${FROM[f.kmFrom!]}`].filter(Boolean).join(', ');
  if (f.verdict !== 'unknown') return `${known}. That distance needs about ${num(f.expected!)} litres at ${num(f.perLitre!)} km a litre${f.perLitreFrom === 'learned' ? ', as on its earlier trips' : ''}.${f.verdict === 'high' ? ' It can also be the engine, traffic, or a tank filled for the next trip.' : ''}`;
  const missing = f.missing.map((m) => ({ km: 'the distance', litres: 'a counted fuel receipt', perLitre: 'how far the vehicle goes on a litre (on its page, or after three trips)' })[m]);
  return `${known ? `${known}. ` : ''}Still missing: ${missing.join(', ')}.`;
}

function OfficeReceipt(p: { path: string; currency: string; onClose: () => void; onDone: (t: Trip, said: string) => void }) {
  const [types, setTypes] = useState<CostKind[]>([]);
  const checked = useSession().branding.approvals === 'all';
  useEffect(() => { api<{ id: string; name: string; isActive: boolean }[]>('/cost-types').then((all) => setTypes(all.filter((x) => x.isActive).map((x) => ({ id: x.id, name: x.name, fuel: isFuel(x.name) }))), () => null); }, []);
  return <ReceiptForm<Trip> {...p} types={types} checked={checked} />;
}

function Amount({ path, kind, currency, left, driver, onClose, onDone }: { path: string; kind: 'given' | 'back'; currency: string; left: number; driver: string | null; onClose: () => void; onDone: (t: Trip, said: string) => void }) {
  const { busy, error, run } = useSave();
  const [amount, setAmount] = useState(kind === 'back' ? String(left) : '');
  const [note, setNote] = useState('');
  const save = () => run(async () => onDone(await api<Trip>(`${path}/money`, { method: 'POST', body: { kind, amount: Number(amount), note: text(note) ?? undefined } }), kind === 'given' ? 'Saved. The driver confirms it on their link.' : 'Saved.'));
  return (
    <FormDialog title={kind === 'given' ? `Give money to ${driver ?? 'the driver'}` : 'Money that came back'} submitLabel="Save" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <Input label={`Amount (${currency})`} type="number" inputMode="decimal" required min={0.01} max={kind === 'back' ? left : undefined} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <Input label="Note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}

function Price({ path, trip: t, onClose, onDone }: { path: string; trip: Trip; onClose: () => void; onDone: (t: Trip, said: string) => void }) {
  const { busy, error, run } = useSave();
  const w = t.waiting;
  const [charge, setCharge] = useState(t.charge?.toString() ?? '');
  const [waiting, setWaiting] = useState((w?.charged ?? w?.suggested)?.toString() ?? '');
  const amount = (v: string) => (v === '' ? null : Number(v));
  const save = () => run(async () => onDone(await api<Trip>(`${path}/price`, { method: 'PATCH', body: { charge: amount(charge), waitingCharge: w ? amount(waiting) : undefined } }), 'Price saved.'));
  return (
    <FormDialog title="What the customer pays" submitLabel="Save" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <Input label={`For the delivery (${t.currency})`} type="number" inputMode="decimal" min={0} step="0.01" value={charge} onChange={(e) => setCharge(e.target.value)} help="Not the goods, only bringing them." />
      {w && (w.stops.length > 0 || w.charged !== null) && <Input label={`For waiting (${t.currency})`} type="number" inputMode="decimal" min={0} step="0.01" value={waiting} onChange={(e) => setWaiting(e.target.value)} help={`It stood there ${span(w.minutes)}, and ${span(w.free)} is free.`} />}
    </FormDialog>
  );
}

function Count({ entry: e, path, cash, onClose, onDone }: { entry: MoneyEntry; path: string; cash: (n: number) => string; onClose: () => void; onDone: (t: Trip) => void }) {
  const { busy, error, run } = useSave();
  const save = () => run(async () => onDone(await api<Trip>(`${path}/money/${e.id}/decide`, { method: 'POST', body: { ok: true } })));
  return (
    <FormDialog title={`Count ${cash(e.amount)} for ${(e.type ?? 'this').toLowerCase()}?`} submitLabel="Yes, count it" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      {e.photoId ? <div className="mx-auto w-48"><PrivatePhoto path={`${path}/photos/${e.photoId}`} label="Receipt" /></div> : <Notice tone="warn">There is no photo of this receipt.</Notice>}
      <p className="text-sm text-muted">Does the receipt say {cash(e.amount)}{e.litres !== null && ` and ${num(e.litres)} litres`}, on the right day? Then it becomes a delivery cost.</p>
    </FormDialog>
  );
}

function Why({ title, help, submit, danger, send, onClose, onDone }: { title: string; help: string; submit: string; danger?: boolean; send: (note: string) => Promise<Trip>; onClose: () => void; onDone: (t: Trip) => void }) {
  const { busy, error, run } = useSave();
  const [note, setNote] = useState('');
  return (
    <FormDialog title={title} submitLabel={submit} danger={danger} onClose={onClose} onSubmit={() => run(async () => onDone(await send(note)))} busy={busy} error={error}>
      <p className="text-sm text-muted">{help}</p>
      <Textarea label="Why" required minLength={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
    </FormDialog>
  );
}
