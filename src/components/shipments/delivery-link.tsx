/**
 * What a delivery link opens, made for a phone. The link's token is the only key; there is no session here.
 *   driver    checks the goods, then hands over: the money, then the receiver's code. Or says why it couldn't be delivered
 *   receiver  confirms what arrived, with a code and/or signature as the business requires
 */
'use client';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { asText, Badge, Button, ChoiceChips, Confirm, EmptyState, Fact, Facts, FormDialog, Input, Notice, Panel, PhotoPicker, Picked, Segmented, SignaturePad, Skeleton, Switch, Textarea } from '@/components/ui';
import { PaidFields, usePaid } from '@/components/cash/paid-fields';
import { ConsentWords } from '@/components/consent/consent-box';
import { api } from '@/lib/api';
import { addressLine, exactMoney } from '@/lib/format';
import { text, useSave } from '@/lib/records';
import { Quantities, QuantityRow, useQuantities } from './quantities';
import { Ask, place as whereIAm, Question, RoadHelp } from './road-help';
import { SharePosition } from './share-position';
import { statusWords, period } from './types';

interface Opened {
  role: 'driver' | 'receiver';
  shipment: {
    number: string;
    status: string;
    destinationAddress: Parameters<typeof addressLine>[0] | null;
    receiverName: string | null;
    expectedDeliveryFrom: string | null;
    expectedDeliveryTo: string | null;
  };
  lines: { lineId: string; lineNumber: number; product: string | null; planned: number; loaded: number | null }[];
  proof: { required: boolean; method: 'code' | 'signature' | 'both' };
  /** The business whose goods these are. */
  business: string;
  /** Why it can't be delivered: only for the rider. */
  failures: { id: string; name: string }[];
  /** Whom to call, and the country for its emergency number. */
  office: { phone: string | null; country: string };
  /** Money to collect at the door. */
  collect: { amount: number; currency: string } | null;
  ask: Ask | null;
  consent: ConsentWords | null;
}

export function DeliveryLink() {
  const { token } = useParams<{ token: string }>();
  const path = `/delivery-links/${token}`;
  const [got, setGot] = useState<Opened>();
  const [error, setError] = useState('');
  const [ask, setAsk] = useState<Ask | null>(null);
  const [step, setStep] = useState<'load' | 'handover'>('load');
  const [done, setDone] = useState<{ title: string; text: string } | null>(null);
  const load = useCallback(() => api<Opened>(path).then((r) => { setGot(r); setAsk(r.ask); }, (e) => setError(e.message)), [path]);
  useEffect(() => {
    load();
  }, [load]);

  if (error) return <Panel><EmptyState title="Can't open this delivery" action={<Button variant="secondary" onClick={() => { setError(''); load(); }}>Try again</Button>}>{error}</EmptyState></Panel>;
  if (done) return <Panel><EmptyState title={done.title}>{done.text}</EmptyState></Panel>;
  if (!got) return <Panel><Skeleton className="h-40 w-full" /></Panel>;

  const { shipment: x, role } = got;
  const rows: QuantityRow[] = got.lines.map((l) => ({ id: l.lineId, label: l.product ?? `Item ${l.lineNumber}`, expected: l.loaded ?? l.planned }));
  const canLoad = role === 'driver' && ['assigned', 'ready', 'dispatched'].includes(x.status);
  const canReceive = ['dispatched', 'in_transit'].includes(x.status);
  const now = canLoad && canReceive ? step : canLoad ? 'load' : canReceive ? 'handover' : null;

  return (
    <div className="space-y-4">
      <Panel>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h1 className="text-xl font-semibold text-fg">Delivery {x.number}</h1>
          <Badge status={x.status}>{statusWords(x.status)}</Badge>
        </div>
        <Facts>
          {x.destinationAddress && <Fact label="Going to">{addressLine(x.destinationAddress)}</Fact>}
          <Fact label="Receiver">{x.receiverName ?? '—'}</Fact>
          <Fact label="Expected">{period(x)}</Fact>
          <Fact label={role === 'driver' ? 'Collect at the door' : 'To pay'}>{got.collect && x.status !== 'delivered' && exactMoney(got.collect.amount, got.collect.currency)}</Fact>
        </Facts>
      </Panel>
      {ask && <Question key={ask.id} path={path} ask={ask} onAnswered={() => setAsk(null)} />}
      {role === 'driver' && ['dispatched', 'in_transit', 'delivery_failed'].includes(x.status) && <SharePosition path={path} consent={got.consent} agreeAt={`${path}/agree`} onAgreed={load} onAsk={setAsk} />}
      {role === 'driver' && !['delivered', 'returned', 'cancelled'].includes(x.status) && <RoadHelp path={path} office={got.office} />}
      {canLoad && canReceive && <Segmented label="Step" value={step} onChange={setStep} items={[{ value: 'load', label: 'Check the goods' }, { value: 'handover', label: 'Hand over' }]} />}
      {now === 'load' && <ConfirmLoad path={path} rows={rows} onDone={() => (canReceive ? setStep('handover') : setDone({ title: 'Goods confirmed', text: 'Open this same link again when you reach the receiver.' }))} />}
      {now === 'handover' && <Receive path={path} rows={rows} business={got.business} proof={got.proof} collect={got.collect} byDriver={role === 'driver'} onDone={(short) => setDone({ title: 'Delivery confirmed', text: short ? 'Thank you. The missing or damaged goods were reported to the sender.' : 'Thank you. You can close this page.' })} />}
      {now === 'handover' && role === 'driver' && <CouldNot path={path} reasons={got.failures} onDone={() => setDone({ title: 'The office knows', text: 'Keep the goods with you until they tell you what to do. Open this link again for the next try.' })} />}
      {x.status === 'delivery_failed' && <Panel><EmptyState title="The office knows it wasn't delivered">Keep the goods with you until they tell you what to do. Then open this link again.</EmptyState></Panel>}
      {!now && x.status !== 'delivery_failed' && <Panel><EmptyState title="Nothing to do right now">This delivery is {statusWords(x.status).toLowerCase()}. Contact the dispatcher if that looks wrong.</EmptyState></Panel>}
    </div>
  );
}

/** Adds the phone's position, only if the person turns it on. */
function usePlace() {
  const [place, setPlace] = useState<{ latitude: number; longitude: number } | null>(null);
  const [problem, setProblem] = useState('');
  const toggle = (on: boolean) => {
    setProblem('');
    if (!on) return setPlace(null);
    if (!navigator.geolocation) return setProblem("This phone can't share its location.");
    navigator.geolocation.getCurrentPosition(
      (p) => setPlace({ latitude: Number(p.coords.latitude.toFixed(6)), longitude: Number(p.coords.longitude.toFixed(6)) }),
      () => setProblem("Couldn't get your location. You can carry on without it."),
      { timeout: 10_000 },
    );
  };
  return { place, field: <Switch checked={!!place} onChange={toggle} label="Add my location" help={problem || 'Optional. Records where this was confirmed.'} /> };
}

function ConfirmLoad({ path, rows, onDone }: { path: string; rows: QuantityRow[]; onDone: () => void }) {
  const q = useQuantities(rows);
  const [note, setNote] = useState('');
  const { place, field } = usePlace();
  const { busy, error, run } = useSave();
  const save = () =>
    run(async () => {
      await api(`${path}/confirm-loading`, { method: 'POST', body: { lines: q.linesWithReasons(), note: text(note), ...place } });
      onDone();
    });
  return (
    <Panel title="Count what you take along">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Quantities value={q} what="With you" capped={false} reasons />
        <Textarea label="Note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        {field}
        {error && <Notice>{error}</Notice>}
        <Button type="submit" size="lg" className="w-full" busy={busy}>Confirm</Button>
      </form>
    </Panel>
  );
}

const NO_CODE = ['Their phone is off', "They can't find it", 'Somebody else received it'];

/** Money first, then the code: once it is given, nobody has a reason to pay any more. */
function Receive({ path, rows, business, proof, collect, byDriver, onDone }: { collect: Opened['collect']; path: string; rows: QuantityRow[]; business: string; proof: Opened['proof']; byDriver: boolean; onDone: (short: boolean) => void }) {
  const q = useQuantities(rows);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [noCode, setNoCode] = useState<string | null>(null);
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [signature, setSignature] = useState('');
  const [note, setNote] = useState('');
  const [counting, setCounting] = useState(!byDriver);
  const [asking, setAsking] = useState(false);
  const paid = usePaid(collect?.amount ?? null);
  const { place, field } = usePlace();
  const { busy, error, setError, run } = useSave();
  const needsCode = proof.required && proof.method !== 'signature';
  const needsSignature = proof.required && proof.method !== 'code';
  const without = needsCode && noCode !== null;

  const save = () => {
    setAsking(false);
    run(async () => {
      const proved = without ? { noCode, photo: photos[0].id } : needsCode ? { code } : {};
      const r = await api(`${path}/receive`, { method: 'POST', body: { lines: q.linesWithReasons(), receiverName: text(name), note: text(note), ...(collect && { paid: paid.body }), ...proved, ...(needsSignature && { signature }), ...place } });
      onDone(r.shortages > 0);
    });
  };
  const check = () => {
    if (collect && !paid.body) return setError('Choose how it was paid.');
    if (without && !noCode) return setError('Choose why there is no code.');
    if (without && !photos.length) return setError('Take a photo first.');
    if (needsSignature && !signature) return setError('Please sign in the box.');
    setError('');
    setAsking(true);
  };

  return (
    <Panel title={byDriver ? 'At the door' : 'Count what arrived'}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (!busy) check(); }}>
        {collect && <PaidFields value={paid} expected={collect.amount} currency={collect.currency} />}
        {needsCode && !without && <CodeField path={path} code={code} setCode={setCode} after={!!collect} onNone={byDriver ? () => { setNoCode(''); setCode(''); setError(''); } : undefined} />}
        {without && (
          <div className="space-y-4 rounded-ctl border border-line p-4">
            <p className="text-sm font-medium text-fg">Why is there no code?</p>
            <ChoiceChips label="Why is there no code?" value={noCode} onChange={(v) => { setNoCode(v); setError(''); }} items={NO_CODE.map((v) => ({ value: v, label: v }))} />
            <PhotoPicker camera max={1} label="Photo of the goods with the receiver, or at the door" photos={photos} onChange={setPhotos} upload={asText} help="The office and the receiver are told that there was no code." />
            <Button size="sm" variant="ghost" onClick={() => { setNoCode(null); setPhotos([]); setError(''); }}>They have the code after all</Button>
          </div>
        )}
        {needsSignature && <Input label={byDriver ? 'Name of who receives it' : 'Your name'} required maxLength={150} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />}
        {needsSignature && <SignaturePad label={byDriver ? 'Their signature' : 'Your signature'} onChange={(png) => { setSignature(png); setError(''); }} />}
        {counting ? (
          <>
            <Quantities value={q} what="Received" reasons />
            <Textarea label="Note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            {field}
          </>
        ) : <Button size="sm" variant="ghost" onClick={() => setCounting(true)}>Something is missing or damaged</Button>}
        {error && <Notice>{error}</Notice>}
        {needsSignature && <p className="text-xs text-muted">{business} keeps the name, the signature and what is confirmed here as proof of this delivery.</p>}
        <Button type="submit" size="lg" className="w-full" busy={busy}>{byDriver ? 'Delivered' : 'Confirm delivery'}</Button>
      </form>
      <Confirm open={asking} onClose={() => setAsking(false)} onConfirm={save} title="Confirm this delivery?" confirmLabel={byDriver ? 'Yes, delivered' : 'Yes, I received these'}>
        {collect && paid.body && <strong className="mb-2 block text-fg">{paid.body.amount ? `${exactMoney(paid.body.amount, collect.currency)} paid ${paid.how === 'transfer' ? 'by transfer' : 'in cash'}.` : 'Nothing was paid.'}</strong>}
        You can&apos;t change it afterwards.
      </Confirm>
    </Panel>
  );
}

/** The receiver sees the code on their own page. Whoever has no internet can get it by SMS; it never shows here. */
function CodeField({ path, code, setCode, after, onNone }: { path: string; code: string; setCode: (v: string) => void; after: boolean; onNone?: () => void }) {
  const { busy, error, run } = useSave();
  const [sent, setSent] = useState<{ sent: boolean; to: string }>();
  const send = () => run(async () => setSent(await api(`${path}/send-code`, { method: 'POST' })));
  return (
    <div className="space-y-3">
      <Input label={after ? 'Money first, then their code' : 'Their delivery code'} required inputMode="numeric" autoComplete="one-time-code" pattern="\d{4}" title="4 digits" maxLength={4} placeholder="4 digits" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} help="The receiver sees it on their delivery page and says it once the goods are in their hands." />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" busy={busy} onClick={send}>{sent ? 'Text it again' : 'Text them the code'}</Button>
        {onNone && <Button size="sm" variant="ghost" onClick={onNone}>They have no code</Button>}
      </div>
      {error && <Notice>{error}</Notice>}
      {sent && !error && (sent.sent ? <Notice tone="ok">Sent to {sent.to}.</Notice> : <Notice tone="warn">The text couldn&apos;t be sent to {sent.to}.{onNone ? ' Press “They have no code” and take a photo.' : ' Ask the office for help.'}</Notice>)}
    </div>
  );
}

/** Nobody there, refused, wrong address. Why, a photo and where the phone is go to the office; the receiver is asked if the rider came. */
function CouldNot({ path, reasons, onDone }: { path: string; reasons: Opened['failures']; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [reasonId, setReason] = useState('');
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<Picked[]>([]);
  const { busy, error, setError, run } = useSave();
  const send = () => (reasonId ? run(async () => { await api(`${path}/failed`, { method: 'POST', body: { reasonId, note: text(note), ...(photos[0] && { photo: photos[0].id }), ...(await whereIAm()) } }); onDone(); }) : setError('Choose why.'));
  return (
    <>
      <Button size="lg" variant="secondary" className="w-full" onClick={() => setOpen(true)}>Couldn&apos;t deliver</Button>
      {open && (
        <FormDialog title="Why couldn't you deliver?" submitLabel="Send to the office" onClose={() => setOpen(false)} onSubmit={() => void send()} busy={busy} error={error}>
          <ChoiceChips label="Why" value={reasonId} onChange={(v) => { setReason(v); setError(''); }} items={reasons.map((r) => ({ value: r.id, label: r.name }))} />
          <PhotoPicker camera max={1} label="Photo of the place" photos={photos} onChange={setPhotos} upload={asText} help="Shows that you were there." />
          <Textarea label="Want to add something?" maxLength={300} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          <p className="text-sm text-muted">Send it from the door: where you are and the time go with it, and the receiver is asked if you came.</p>
        </FormDialog>
      )}
    </>
  );
}
