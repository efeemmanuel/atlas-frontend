/**
 * What a delivery link opens, made for a phone. The link's token is the only key; there is no session here.
 *   driver    checks the load, then hands over: the receiver confirms on the driver's phone
 *   receiver  confirms what arrived, with a code and/or signature as the business requires
 */
'use client';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Checkbox, Confirm, EmptyState, Fact, Facts, Input, Notice, Panel, Segmented, SignaturePad, Skeleton, Switch, Textarea } from '@/components/ui';
import { PaidFields, usePaid } from '@/components/cash/paid-fields';
import { ConsentWords } from '@/components/consent/consent-box';
import { period } from '@/components/orders/types';
import { api, ApiError } from '@/lib/api';
import { addressLine, exactMoney, words } from '@/lib/format';
import { text, useSave } from '@/lib/records';
import { Quantities, QuantityRow, useQuantities } from './quantities';
import { DriverTrip } from '@/components/trips/driver-trip';
import { DriverLoad } from '@/components/waybills/driver-load';
import { Ask, Question, RoadHelp } from './road-help';
import { SharePosition } from './share-position';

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
  lines: { lineId: string; lineNumber: number; product?: string; unit?: string; planned: number | null; loaded: number | null }[];
  /** Two people count the load. Blind: the driver counts first, so the numbers above are null. */
  countTwice: boolean;
  blind: boolean;
  proof: { required: boolean; method: 'code' | 'signature' | 'both' };
  /** The business whose goods these are. */
  business: string;
  /** Whom to call, and the country for its emergency number. */
  office: { phone: string | null; country: string };
  /** The doors are sealed: the number is read before they are opened. */
  sealed: boolean;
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
  /** The delivery closed this link, but the driver still hands in receipts. */
  const [after, setAfter] = useState(false);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [step, setStep] = useState<'load' | 'handover'>('load');
  const [done, setDone] = useState<{ title: string; text: string } | null>(null);
  const load = useCallback(() => api<Opened>(path).then((r) => { setGot(r); setAsk(r.ask); }, async (e: ApiError) => {
    if (e.code === 'LINK_INVALID' && (await api(`${path}/trip`).then(() => true, () => false))) return setAfter(true);
    setError(e.message);
  }), [path]);
  useEffect(() => {
    load();
  }, [load]);

  if (error) return <Panel><EmptyState title="Can't open this delivery" action={<Button variant="secondary" onClick={() => { setError(''); load(); }}>Try again</Button>}>{error}</EmptyState></Panel>;
  if (after) return <div className="space-y-4"><Panel><EmptyState title="Delivered">Thank you. Finish the trip here: your receipts and the odometer. This page stays open for three days.</EmptyState></Panel><DriverTrip path={path} /></div>;
  if (done) return <div className="space-y-4"><Panel><EmptyState title={done.title}>{done.text}</EmptyState></Panel>{got?.role === 'driver' && <DriverTrip path={path} />}</div>;
  if (!got) return <Panel><Skeleton className="h-40 w-full" /></Panel>;

  const { shipment: x, role } = got;
  const rows: QuantityRow[] = got.lines.map((l) => ({ id: l.lineId, label: l.product ?? `Line ${l.lineNumber}`, unit: l.unit ?? '', expected: l.loaded ?? l.planned ?? 0 }));
  // Before leaving the trip comes first; on the road, handing over does.
  const before = ['assigned', 'ready'].includes(x.status);
  const canLoad = role === 'driver' && !got.countTwice && ['assigned', 'ready', 'dispatched'].includes(x.status);
  const canReceive = !got.blind && ['dispatched', 'in_transit'].includes(x.status);
  const now = canLoad && canReceive ? step : canLoad ? 'load' : canReceive ? 'handover' : null;

  return (
    <div className="space-y-4">
      <Panel>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h1 className="text-xl font-semibold text-fg">Delivery {x.number}</h1>
          <Badge status={x.status}>{words(x.status)}</Badge>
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
      {role === 'driver' && !['delivered', 'returned', 'cancelled'].includes(x.status) && <DriverLoad key={x.status} path={path} onChanged={load} />}
      {role === 'driver' && before && <DriverTrip path={path} onChanged={load} />}
      {canLoad && canReceive && <Segmented label="Step" value={step} onChange={setStep} items={[{ value: 'load', label: 'Check the load' }, { value: 'handover', label: 'Hand over' }]} />}
      {now === 'load' && <ConfirmLoad path={path} rows={rows} onDone={() => (canReceive ? setStep('handover') : setDone({ title: 'Load confirmed', text: 'Open this same link again when you reach the receiver.' }))} />}
      {now === 'handover' && <Receive path={path} rows={rows} business={got.business} proof={got.proof} collect={got.collect} sealed={got.sealed} byDriver={role === 'driver'} onDone={(short) => setDone({ title: 'Delivery confirmed', text: short ? 'Thank you. The missing or damaged goods were reported to the sender.' : 'Thank you. You can close this page.' })} />}
      {!now && !got.blind && !(got.countTwice && before) && <Panel><EmptyState title="Nothing to do right now">This shipment is {words(x.status).toLowerCase()}. Contact the dispatcher if that looks wrong.</EmptyState></Panel>}
      {role === 'driver' && !before && <DriverTrip path={path} onChanged={load} />}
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
    <Panel title="Count what is on your vehicle">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Quantities value={q} what="On the vehicle" capped={false} reasons />
        <Textarea label="Note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        {field}
        {error && <Notice>{error}</Notice>}
        <Button type="submit" size="lg" className="w-full" busy={busy}>Confirm load</Button>
      </form>
    </Panel>
  );
}

function Receive({ path, rows, business, proof, collect, sealed, byDriver, onDone }: { collect: Opened['collect']; sealed: boolean; path: string; rows: QuantityRow[]; business: string; proof: Opened['proof']; byDriver: boolean; onDone: (short: boolean) => void }) {
  const q = useQuantities(rows);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [signature, setSignature] = useState('');
  const [note, setNote] = useState('');
  const [seal, setSeal] = useState({ number: '', broken: false });
  const [asking, setAsking] = useState(false);
  const paid = usePaid(collect?.amount ?? null);
  const { place, field } = usePlace();
  const { busy, error, setError, run } = useSave();
  const needsCode = proof.required && proof.method !== 'signature';
  const needsSignature = proof.required && proof.method !== 'code';

  const save = () => {
    setAsking(false);
    run(async () => {
      const r = await api(`${path}/receive`, { method: 'POST', body: { lines: q.linesWithReasons(), receiverName: text(name), note: text(note), ...(collect && { paid: paid.body }), ...(needsCode && { code }), ...(needsSignature && { signature }), ...(sealed && (seal.broken ? { sealBroken: true } : { sealNumber: seal.number })), ...place } });
      onDone(r.shortages > 0);
    });
  };
  const check = () => {
    if (collect && !paid.body) return setError('Choose how it was paid.');
    if (needsSignature && !signature) return setError('Please sign in the box.');
    setError('');
    setAsking(true);
  };

  return (
    <Panel title={byDriver ? 'Hand this phone to the receiver' : 'Count what arrived'}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy) check(); }}>
        {sealed && (
          <div className="space-y-2">
            <Input label="Number on the seal of the doors" required={!seal.broken} disabled={seal.broken} maxLength={40} autoComplete="off" value={seal.broken ? '' : seal.number} onChange={(e) => setSeal({ ...seal, number: e.target.value })} help="Read it before the doors are opened." />
            <Checkbox label="The seal was broken or gone" checked={seal.broken} onChange={(e) => setSeal({ ...seal, broken: e.target.checked })} />
          </div>
        )}
        <Quantities value={q} what="Received" reasons />
        {collect && <PaidFields value={paid} expected={collect.amount} currency={collect.currency} />}
        <Input label="Your name" required={needsSignature} maxLength={150} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        {needsCode && <CodeField path={path} code={code} setCode={setCode} />}
        {needsSignature && <SignaturePad label="Your signature" onChange={(png) => { setSignature(png); setError(''); }} />}
        <Textarea label="Note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        {field}
        {error && <Notice>{error}</Notice>}
        <p className="text-xs text-muted">{business} keeps {needsSignature ? 'your name, your signature' : 'your name'} and what you confirm here as proof of this delivery.</p>
        <Button type="submit" size="lg" className="w-full" busy={busy}>Confirm delivery</Button>
      </form>
      <Confirm open={asking} onClose={() => setAsking(false)} onConfirm={save} title="Confirm this delivery?" confirmLabel="Yes, I received these">
        {collect && paid.body && <strong className="mb-2 block text-fg">{paid.body.amount ? `${exactMoney(paid.body.amount, collect.currency)} paid ${paid.how === 'transfer' ? 'by transfer' : 'in cash'}.` : 'Nothing was paid.'}</strong>}
        Check the quantities first. You can&apos;t change them afterwards.
      </Confirm>
    </Panel>
  );
}

/** The 6-digit code goes to the receiver's phone number on the shipment, never to this page. */
function CodeField({ path, code, setCode }: { path: string; code: string; setCode: (v: string) => void }) {
  const { busy, error, run } = useSave();
  const [sent, setSent] = useState<{ sent: boolean; to: string; saved?: boolean; expiresInMinutes: number }>();
  const send = () => run(async () => setSent(await api(`${path}/send-code`, { method: 'POST' })));
  return (
    <div className="space-y-3">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1"><Input label="Delivery code" required inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" title="6 digits" maxLength={6} placeholder="6 digits" value={code} onChange={(e) => setCode(e.target.value.trim())} /></div>
        <Button variant="secondary" busy={busy} onClick={send}>{sent ? 'Send again' : 'Send code'}</Button>
      </div>
      {error && <Notice>{error}</Notice>}
      {sent && !error && (sent.sent ? <Notice tone="ok">Code sent to {sent.to}{sent.saved && ', the number saved for this customer'}. It works for {sent.expiresInMinutes} minutes.</Notice> : <Notice tone="warn">The code couldn&apos;t be sent to {sent.to}. Ask the dispatcher for help.</Notice>)}
    </div>
  );
}
