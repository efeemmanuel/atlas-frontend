/**
 * What a delivery link opens, made for a phone. The link's token is the only key; there is no session here.
 * A rider of the business has a page with all of theirs instead (rider-page), which opens each one with `OneDelivery`.
 * Without network the answers are kept on the phone and sent later (lib/offline.ts).
 *   driver    checks the goods, then hands over: the money, then the receiver's code. Or says why it couldn't be delivered
 *   receiver  confirms what arrived, with a code and/or signature as the business requires
 */
'use client';
import { useCallback, useState } from 'react';
import { BusinessHeader } from '@/components/client-page/business-header';
import { asText, Badge, Button, ChoiceChips, CodeInput, Confirm, EmptyState, Fact, Facts, FormDialog, Input, Notice, Panel, PhotoPicker, Picked, Segmented, SignaturePad, Skeleton, Switch, Textarea, TextLink } from '@/components/ui';
import { PaidFields, usePaid } from '@/components/cash/paid-fields';
import { ConsentWords } from '@/components/consent/consent-box';
import { api, ApiError } from '@/lib/api';
import { addressLine, clock, day, exactMoney } from '@/lib/format';
import { Kept, sendOrKeep, useKept, useOffline, useSaved, useToken } from '@/lib/offline';
import { text, useSave } from '@/lib/records';
import { KeptPanel } from '@/components/rider-page/kept-panel';
import { Quantities, QuantityRow, useQuantities } from './quantities';
import { Ask, place as whereIAm, Question, RoadHelp } from './road-help';
import { SharePosition } from './share-position';
import { Answer, statusWords, period } from './types';

export interface Opened {
  role: 'driver' | 'receiver';
  shipment: {
    number: string;
    status: string;
    destinationAddress: (Parameters<typeof addressLine>[0] & { latitude?: number | string | null; longitude?: number | string | null }) | null;
    receiverName: string | null;
    receiverPhone: string | null;
    expectedDeliveryFrom: string | null;
    expectedDeliveryTo: string | null;
  };
  lines: { lineId: string; lineNumber: number; product: string | null; planned: number; loaded: number | null }[];
  /** They said already that they took the goods. */
  checked?: boolean;
  proof: { required: boolean; method: 'code' | 'signature' | 'both'; /** The business wants one every time. */ photo?: boolean };
  /** Who has the code: the client passes it on, unless the business tells receivers itself. */
  codeWith?: 'client' | 'receiver';
  /** Too many wrong codes: only a photo and the place finish it now. */
  codeLocked?: boolean;
  /** The business whose goods these are. */
  business: string;
  logoUrl: string | null;
  brandColor: string | null;
  /** Why it can't be delivered: only for the rider. */
  failures: { id: string; name: string; /** Not without a photo of the place. */ photo?: boolean }[];
  /** Whom to call, and the country for its emergency number. */
  office: { phone: string | null; country: string };
  timezone?: string;
  /** For a rider from outside on the road: did they say that this one is next? */
  going?: boolean | null;
  /** What the receiver said about being there. */
  answer?: ReceiverSays | null;
  /** Money to collect at the door. */
  collect: { amount: number; currency: string } | null;
  ask: Ask | null;
  consent: ConsentWords | null;
}

export interface ReceiverSays { is: Answer; person: string | null; phone: string | null; note: string | null; day: string | null; before: string | null }
/** What the rider has to know before the door. A yes changes nothing. */
export function ReceiverAnswer({ says: a, zone }: { says?: ReceiverSays | null; zone?: string }) {
  if (!a || a.is === 'yes') return null;
  const note = a.note && `“${a.note}”`;
  if (a.is === 'someone_else') return <Notice tone="info" title={`${a.person} receives it`}>{a.phone && <TextLink href={`tel:${a.phone}`}>{a.phone}</TextLink>} {note} They have the code.</Notice>;
  if (a.is === 'leave_with') return <Notice tone="info" title="Nobody is at home. Leave it with:">{note} Ask them for the code.</Notice>;
  if (a.is === 'before') return <Notice tone="warn" title={`They leave at ${clock(a.before!, zone)}`}>{note || 'Try to be there before that.'}</Notice>;
  if (a.is === 'another_day') return <Notice tone="warn" title={`They ask for ${day(a.day!)}`}>{note} Call the office before you go there.</Notice>;
  return <Notice tone="warn" title="They gave another address">{note} Call the office before you go there.</Notice>;
}

interface Done { title: string; text: string }
/** The last word on this delivery is on the phone and not at Atlas yet. */
export const doneOn = (kept: Kept[], path: string) => kept.some((k) => !k.problem && (k.path === `${path}/receive` || k.path === `${path}/failed`));
/** They took the goods: Atlas knows it, or it waits on this phone. */
export const checkedOn = (kept: Kept[], path: string, got: Opened) => !!got.checked || kept.some((k) => !k.problem && k.path === `${path}/confirm-loading`);
export const SAVED: Done = { title: 'Saved on this phone', text: 'It is sent by itself when there is network.' };

export function DeliveryLink() {
  const token = useToken();
  const path = `/delivery-links/${token}`;
  useOffline('/d/');
  const { got, error, reload } = useSaved<Opened>(path);
  const again = useCallback(() => void reload(), [reload]);
  const box = useKept(again);
  const [done, setDone] = useState<Done | null>(null);
  const mine = { ...box, kept: box.kept.filter((k) => k.path.startsWith(`${path}/`)) };

  if (done) return <div className="space-y-4"><KeptPanel {...mine} /><Panel><EmptyState title={done.title}>{done.text}</EmptyState></Panel></div>;
  if (!got) return <Panel>{error ? <EmptyState title="Can't open this delivery" action={<Button variant="secondary" onClick={again}>Try again</Button>}>{error}</EmptyState> : <Skeleton className="h-40 w-full" />}</Panel>;
  return (
    <div className="space-y-4">
      <BusinessHeader business={{ name: got.data.business, logoUrl: got.data.logoUrl, brandColor: got.data.brandColor }}>One delivery</BusinessHeader>
      {!got.fresh && <Notice tone="warn" title="No network">You can go on: what you do is saved on this phone. This is from {clock(new Date(got.at).toISOString())}.</Notice>}
      <KeptPanel {...mine} />
      <OneDelivery path={path} got={got.data} kept={doneOn(mine.kept, path)} checked={checkedOn(mine.kept, path, got.data)} onDone={setDone} reload={reload} />
    </div>
  );
}

/** `reload`: this delivery is a page of its own, so its position is shared from here too. */
export function OneDelivery({ path, got, kept, checked, onDone, reload }: { path: string; got: Opened; kept: boolean; checked: boolean; onDone: (d: Done) => void; reload?: () => Promise<void> }) {
  const [heard, setHeard] = useState<Ask | null>();
  const [step, setStep] = useState<'load' | 'handover'>(checked ? 'handover' : 'load');
  const { shipment: x, role } = got;
  const ask = reload ? (heard === undefined ? got.ask : heard) : null;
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
          <Fact label="Receiver">{x.receiverName ?? '—'}{x.receiverPhone && <> · <TextLink href={`tel:${x.receiverPhone}`}>{x.receiverPhone}</TextLink></>}</Fact>
          <Fact label="Expected">{period(x)}</Fact>
          <Fact label={role === 'driver' ? 'Collect at the door' : 'To pay'}>{got.collect && x.status !== 'delivered' && exactMoney(got.collect.amount, got.collect.currency)}</Fact>
        </Facts>
      </Panel>
      <ReceiverAnswer says={got.answer} zone={got.timezone} />
      {ask && <Question key={ask.id} path={path} ask={ask} onAnswered={() => setHeard(null)} />}
      {reload && !kept && got.going != null && <GoingThere path={path} going={got.going} client={got.codeWith !== 'receiver'} reload={reload} />}
      {reload && role === 'driver' && ['dispatched', 'in_transit', 'delivery_failed'].includes(x.status) && <SharePosition path={path} consent={got.consent} agreeAt={`${path}/agree`} onAgreed={reload} onAsk={setHeard} />}
      {role === 'driver' && !['delivered', 'returned', 'cancelled'].includes(x.status) && <RoadHelp path={path} office={got.office} />}
      {kept ? <Panel><EmptyState title={SAVED.title}>{SAVED.text}</EmptyState></Panel> : (
        <>
          {canLoad && canReceive && <Segmented label="Step" value={step} onChange={setStep} items={[{ value: 'load', label: 'Check the goods' }, { value: 'handover', label: 'Hand over' }]} />}
          {now === 'load' && <ConfirmLoad path={path} label={`${x.number}: goods checked`} rows={rows} onDone={(saved) => (canReceive ? setStep('handover') : onDone(saved ? SAVED : { title: 'Goods confirmed', text: 'Open this same page again when you reach the receiver.' }))} />}
          {now === 'handover' && <Receive locked={!!got.codeLocked} client={got.codeWith !== 'receiver'} path={path} label={`${x.number}: delivered`} rows={rows} business={got.business} proof={got.proof} collect={got.collect} byDriver={role === 'driver'} onDone={(short) => onDone(short === 'kept' ? SAVED : { title: 'Delivery confirmed', text: short ? 'Thank you. The missing or damaged goods were reported to the sender.' : role === 'driver' ? 'Well done.' : 'Thank you. You can close this page.' })} />}
          {now === 'handover' && role === 'driver' && <CouldNot path={path} label={`${x.number}: not delivered`} reasons={got.failures} onDone={(saved) => onDone(saved ? SAVED : { title: 'The office knows', text: 'Keep the goods with you until they tell you what to do. Open this again for the next try.' })} />}
          {x.status === 'delivery_failed' && <Panel><EmptyState title="The office knows it wasn't delivered">Keep the goods with you until they tell you what to do. Then open this again.</EmptyState></Panel>}
          {!now && x.status !== 'delivery_failed' && <Panel><EmptyState title="Nothing to do right now">This delivery is {statusWords(x.status).toLowerCase()}. Contact the dispatcher if that looks wrong.</EmptyState></Panel>}
        </>
      )}
    </div>
  );
}

/** A rider from outside carries goods of others too: only they know when this one is next. Needs network: said hours later it would be wrong. */
function GoingThere({ path, going, client, reload }: { path: string; going: boolean; client: boolean; reload: () => Promise<void> }) {
  const { busy, error, run } = useSave();
  const say = (next: boolean) => run(async () => { await api(`${path}/going-there`, { method: 'POST', body: { going: next } }); await reload(); });
  return (
    <Panel title={going ? 'You are going there now' : 'Other stops before this one?'}>
      <div className="space-y-4">
        <p className="text-sm text-muted">{going ? `The ${client ? 'sender and their customer' : 'receiver'} can see when you arrive.` : 'Do them first. Press this when you leave for this one, so nobody calls you to ask.'}</p>
        {error && <Notice>{error}</Notice>}
        <Button size="lg" variant={going ? 'secondary' : 'primary'} className="w-full" busy={busy} onClick={() => say(!going)}>{going ? 'I have another stop first' : 'I’m going there now'}</Button>
      </div>
    </Panel>
  );
}

/** One number for one answer, however often it is sent. */
const useRefOf = () => useState(() => crypto.randomUUID?.() ?? '')[0];

/** Adds the phone's position, only if the person turns it on. */
function usePlace(door?: boolean) {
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
  return { place, field: <Switch checked={!!place} onChange={toggle} label={door ? 'Remember this place' : 'Add my location'} help={problem || (door ? 'The next rider finds this address on the map.' : 'Optional. Records where this was confirmed.')} /> };
}

function ConfirmLoad({ path, label, rows, onDone }: { path: string; label: string; rows: QuantityRow[]; onDone: (kept: boolean) => void }) {
  const ref = useRefOf();
  const q = useQuantities(rows);
  const [note, setNote] = useState('');
  const { place, field } = usePlace();
  const { busy, error, run } = useSave();
  const save = () =>
    run(async () => {
      onDone((await sendOrKeep(ref, `${path}/confirm-loading`, { lines: q.linesWithReasons(), note: text(note), ...place }, label)).kept);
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

const TOO_MANY = 'Too many wrong codes';
const NO_CODE = ['Their phone is off', "They can't find it", 'Somebody else received it'];

/** Money first, then the code: once it is given, nobody has a reason to pay any more. */
function Receive({ locked: before, client, path, label, rows, business, proof, collect, byDriver, onDone }: { locked: boolean; /** The client has the code and passes it on. */ client: boolean; collect: Opened['collect']; path: string; label: string; rows: QuantityRow[]; business: string; proof: Opened['proof']; byDriver: boolean; onDone: (short: boolean | 'kept') => void }) {
  const ref = useRefOf();
  /** Nobody can check the code now, so a photo goes with it. */
  const [unchecked, setUnchecked] = useState(false);
  const q = useQuantities(rows);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [locked, setLocked] = useState(before);
  const [noCode, setNoCode] = useState<string | null>(before ? TOO_MANY : null);
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [signature, setSignature] = useState('');
  const [note, setNote] = useState('');
  const [counting, setCounting] = useState(!byDriver);
  const [asking, setAsking] = useState(false);
  const paid = usePaid(collect?.amount ?? null);
  const { place, field } = usePlace(byDriver);
  const { busy, error, setError, run } = useSave();
  const needsCode = proof.required && proof.method !== 'signature';
  const needsSignature = proof.required && proof.method !== 'code';
  const without = needsCode && noCode !== null, always = byDriver && !!proof.photo && !without;

  const save = () => {
    setAsking(false);
    run(async () => {
      const proved = without ? { noCode, photo: photos[0].id } : needsCode ? { code, ...(photos[0] && { photo: photos[0].id }) } : photos[0] ? { photo: photos[0].id } : {};
      // Without the code, where they stand is part of the proof.
      const here = locked || without ? await whereIAm() : {};
      const r = await sendOrKeep<{ shortages: number }>(ref, `${path}/receive`, { lines: q.linesWithReasons(), receiverName: text(name), note: text(note), ...(collect && { paid: paid.body }), ...proved, ...(needsSignature && { signature }), ...place, ...here }, label, () => {
        if (!needsCode || photos.length) return;
        setUnchecked(true);
        throw new Error('No network, so nobody can check the code now. Take a photo too, then press Delivered again.');
      }).catch((e) => {
        if (e instanceof ApiError && e.code === 'CODE_ATTEMPTS_EXCEEDED') { setLocked(true); setNoCode(TOO_MANY); setCode(''); }
        throw e;
      });
      onDone(r.kept ? 'kept' : r.answer.shortages > 0);
    });
  };
  const check = () => {
    if (collect && !paid.body) return setError('Choose how it was paid.');
    if (without && !noCode) return setError('Choose why there is no code.');
    if ((without || always) && !photos.length) return setError('Take a photo first.');
    if (needsSignature && !signature) return setError('Please sign in the box.');
    setError('');
    setAsking(true);
  };

  // Only the rider's phone is surely where the goods are.
  if (locked && needsCode && !byDriver) return <Panel title="Count what arrived"><Notice tone="warn">Too many wrong codes, so the code no longer works for this delivery. The rider finishes it with a photo, or call {business}.</Notice></Panel>;

  return (
    <Panel title={byDriver ? 'At the door' : 'Count what arrived'}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (!busy) check(); }}>
        {collect && <PaidFields value={paid} expected={collect.amount} currency={collect.currency} />}
        {needsCode && !without && <CodeField client={client} path={path} code={code} setCode={setCode} after={!!collect} onNone={byDriver ? () => { setNoCode(''); setCode(''); setError(''); } : undefined} />}
        {always && !unchecked && <PhotoPicker camera max={1} label="Photo of the goods with who got them, or at the door" photos={photos} onChange={(p) => { setPhotos(p); setError(''); }} upload={asText} help={`${business} wants one of every delivery.`} />}
        {unchecked && !without && <PhotoPicker camera max={1} label="Photo of the goods with who got them, or at the door" photos={photos} onChange={(p) => { setPhotos(p); setError(''); }} upload={asText} help="The code is checked when there is network. If it is wrong, the office is told." />}
        {without && (
          <div className="space-y-4 rounded-ctl border border-line p-4">
            {locked ? <Notice tone="warn">Too many wrong codes, so the code no longer works for this delivery. Take a photo and press Delivered: where you are goes with it.</Notice> : <p className="text-sm font-medium text-fg">Why is there no code?</p>}
            {!locked && <ChoiceChips label="Why is there no code?" value={noCode} onChange={(v) => { setNoCode(v); setError(''); }} items={NO_CODE.map((v) => ({ value: v, label: v }))} />}
            <PhotoPicker camera max={1} label="Photo of the goods with who got them, or at the door" photos={photos} onChange={setPhotos} upload={asText} help={`The office and ${client ? 'the client' : 'whoever waits for it'} are told that there was no code.`} />
            {!locked && <Button size="sm" variant="ghost" onClick={() => { setNoCode(null); setPhotos([]); setError(''); }}>They have the code after all</Button>}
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
        {error && !(locked && error.startsWith('Too many')) && <Notice>{error}</Notice>}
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

/** The client passes the code on (or the receiver has it on their own page). It can be sent again; it never shows here. */
function CodeField({ client, path, code, setCode, after, onNone }: { client: boolean; path: string; code: string; setCode: (v: string) => void; after: boolean; onNone?: () => void }) {
  const { busy, error, run } = useSave();
  const [sent, setSent] = useState<{ sent: boolean; to: string }>();
  const send = () => run(async () => setSent(await api(`${path}/send-code`, { method: 'POST' })));
  return (
    <div className="space-y-3">
      <CodeInput label={after ? 'Money first, then their code' : 'Their delivery code'} length={4} value={code} onChange={setCode} help={client ? 'They got it from the client and say it once the goods are in their hands.' : 'They see it on their delivery page and say it once the goods are in their hands.'} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" busy={busy} onClick={send}>{sent ? 'Send it again' : client ? 'Send the code to the client again' : 'Text them the code'}</Button>
        {onNone && <Button size="sm" variant="ghost" onClick={onNone}>They have no code</Button>}
      </div>
      {error && <Notice>{error}</Notice>}
      {sent && !error && (sent.sent ? <Notice tone="ok">Sent to {sent.to}.{client && ' Ask the receiver to call them for it.'}</Notice> : <Notice tone="warn">It couldn&apos;t be sent to {sent.to}.{onNone ? ' Press “They have no code” and take a photo.' : ' Ask the office for help.'}</Notice>)}
    </div>
  );
}

/** Nobody there, refused, wrong address. Why, a photo and where the phone is go to the office; the client or the receiver is asked if the rider came. */
function CouldNot({ path, label, reasons, onDone }: { path: string; label: string; reasons: Opened['failures']; onDone: (kept: boolean) => void }) {
  const ref = useRefOf();
  const [open, setOpen] = useState(false);
  const [reasonId, setReason] = useState('');
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<Picked[]>([]);
  const { busy, error, setError, run } = useSave();
  const needsPhoto = !!reasons.find((r) => r.id === reasonId)?.photo;
  const send = () => (!reasonId ? setError('Choose why.') : needsPhoto && !photos[0] ? setError('Take a photo of the place first.') : run(async () => { onDone((await sendOrKeep(ref, `${path}/failed`, { reasonId, note: text(note), ...(photos[0] && { photo: photos[0].id }), ...(await whereIAm()) }, label)).kept); }));
  return (
    <>
      <Button size="lg" variant="secondary" className="w-full" onClick={() => setOpen(true)}>Couldn&apos;t deliver</Button>
      {open && (
        <FormDialog title="Why couldn't you deliver?" submitLabel="Send to the office" onClose={() => setOpen(false)} onSubmit={() => void send()} busy={busy} error={error}>
          <ChoiceChips label="Why" value={reasonId} onChange={(v) => { setReason(v); setError(''); }} items={reasons.map((r) => ({ value: r.id, label: r.name }))} />
          <PhotoPicker camera max={1} label="Photo of the place" photos={photos} onChange={(v) => { setPhotos(v); setError(''); }} upload={asText} help={needsPhoto ? 'Needed: it shows that you were there.' : 'Shows that you were there.'} />
          <Textarea label="Want to add something?" maxLength={300} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          <p className="text-sm text-muted">Send it from the door: where you are and the time go with it, and somebody is asked if you came.</p>
        </FormDialog>
      )}
    </>
  );
}
