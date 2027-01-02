/** What a receiver sees of their delivery: when it comes, where it is, and who to call. No session here; the token is the key. */
'use client';
import { CheckCircle2, Mail, Phone, Undo2 } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { BusinessHeader } from '@/components/client-page/business-header';
import { ShareWithCustomer } from '@/components/client-page/share-with-customer';
import { ClientGate } from '@/components/client-page/sign-in';
import { ahead, freshness, useLive, useNow } from '@/components/command/data';
import type { Step } from '@/components/map/drive';
import { GoalPin, MovingPin, VehiclePin } from '@/components/map/icons';
import { PublicMap } from '@/components/map/lazy';
import type { Pin } from '@/components/map/map-view';
import { Button, EmptyState, Notice, Panel, Skeleton, Steps, Switch, TextLink, Timeline } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, day, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { AreYouReady, Ready } from './are-you-ready';

interface Tracked {
  business: { name: string; logoUrl: string | null; brandColor: string | null; phone: string | null; email: string | null; timezone: string; country: string };
  number: string;
  status: string;
  /** Whose goods they are. */
  from: string | null;
  /** It ended, or the rider left again: when. */
  over: { at: string } | null;
  /** Only on the client's page: who it goes to, and what happened. */
  receiver?: string | null;
  steps?: { at: string; text: string }[];
  mayShare?: boolean;
  dueBy: string | null;
  /** Until it is there: what they answered to "will somebody be there?". Null on a page that only shows. */
  ready: Ready | null;
  deliveredAt: string | null;
  /** What they say to the rider once the goods are there. Only on the receiver's own page. */
  code?: string | null;
  /** It came to the door and left again: what the rider said, and what they answered. */
  visit?: { reason: string; at: string; came: boolean | null } | null;
  carrier: { driver: string | null; vehicleType: string | null; registrationNumber: string | null } | null;
  arrival: { from: string; to: string; traffic: boolean; trafficMinutes: number; /** Deliveries that come first. */ before: number; /** False: others on this trip are not on the map, so it may be later. */ sure: boolean; /** False: the rider's phone is silent. */ heard: boolean } | null;
  position: { latitude: number; longitude: number; heading: number | null; recent?: Step[] | null; seenAt: string } | null;
  destination: { latitude: number; longitude: number } | null;
  route: [number, number][] | null;
  /** The rider goes to somebody else first: the map comes when it is their turn. */
  mapLater?: boolean;
  /** A rider from outside who may go to others first. */
  othersFirst?: boolean;
  /** They hear every so many minutes where it is, and can stop that here. */
  regular: { every: number; on: boolean } | null;
}
const STAGE: Record<string, number> = { dispatched: 1, in_transit: 1, delivery_failed: 1, returned: 1, delivered: 2 };
const VEHICLE: Record<string, string> = { motorbike: 'motorbike', car: 'car', van: 'van', bus: 'bus', truck: 'truck', tanker: 'tanker', tricycle: 'tricycle', bicycle: 'bicycle', pickup: 'pickup', trailer: 'trailer' };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function Regular({ path, regular, onSaved }: { path: string; regular: { every: number; on: boolean }; onSaved: () => void }) {
  const { busy, error, run } = useSave();
  const [on, setOn] = useState(regular.on);
  const change = (v: boolean) => run(async () => { await api(path, { method: 'POST', body: { on: v } }); setOn(v); onSaved(); });
  return (
    <Panel>
      {error && <div className="mb-3"><Notice>{error}</Notice></div>}
      <Switch checked={on} disabled={busy} onChange={change} label={`Message me every ${regular.every} minutes`} help="Where it is and when it arrives, until it is there. This page always shows the time too." />
    </Panel>
  );
}

/** Their word against the rider's, in one tap. */
function DidTheyCome({ path, visit, client, clock, onSaved }: { client: boolean; path: string; visit: NonNullable<Tracked['visit']>; clock: (d: string) => string; onSaved: () => void }) {
  const { busy, error, run } = useSave();
  const say = (came: boolean) => run(async () => { await api(path, { method: 'POST', body: { came } }); onSaved(); });
  return (
    <Panel title="Did the rider come?">
      <p className="text-sm text-fg">The rider told us at {clock(visit.at)}: “{visit.reason}”.{client && visit.came === null && ' Please ask your customer.'}</p>
      {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      {visit.came === null
        ? <div className="mt-4 grid grid-cols-2 gap-3"><Button size="lg" variant="secondary" disabled={busy} onClick={() => say(true)}>Yes, they came</Button><Button size="lg" variant="secondary" disabled={busy} onClick={() => say(false)}>No, nobody came</Button></div>
        : <p role="status" className="mt-2 text-sm text-muted">{visit.came ? 'Thank you. You said the rider came.' : 'Thank you for telling us. The office looks into it.'}</p>}
    </Panel>
  );
}

/** What somebody got from the business or from the client: the receiver's own page, or one that only shows this delivery. */
export function TrackPage() {
  return <Tracking path={`/track/${useParams<{ token: string }>().token}`} />;
}
/** The same for the client, from their page (/s/<token>): with what happened, the code, and a button to pass it on. */
export function SenderTrackPage() {
  const { token, id } = useParams<{ token: string; id: string }>();
  const [again, setAgain] = useState(0);
  return (
    <>
      <p className="mb-4 text-sm"><TextLink href={`/s/${token}`}>All your deliveries</TextLink></p>
      <Tracking key={again} client={{ token, id }} path={`/client-page/${token}/deliveries/${id}`} onSignedIn={() => setAgain((n) => n + 1)} />
    </>
  );
}

function Tracking({ path, client, onSignedIn }: { path: string; client?: { token: string; id: string }; onSignedIn?: () => void }) {
  const [version, setVersion] = useState(0);
  const { data: x, error } = useLive<Tracked>(path, 10, version);
  const calm = useSyncExternalStore(() => () => {}, still, () => true);
  const now = useNow(15_000);
  const pins = useMemo(() => {
    const list: Pin[] = [];
    if (x?.destination) list.push({ id: 'goal', lat: x.destination.latitude, lng: x.destination.longitude, label: 'Where it is delivered', node: <GoalPin />, z: 1 });
    if (x?.position) {
      const { latitude, longitude, heading, seenAt, recent } = x.position;
      const type = x.carrier?.vehicleType ?? 'truck';
      list.push({ id: 'vehicle', lat: latitude, lng: longitude, heading, seenAt, recent, label: 'Your delivery', z: 2, node: heading === null ? <VehiclePin type={type} state="on_road" selected /> : <MovingPin type={type} state="on_road" selected fresh={freshness(seenAt, now)} /> });
    }
    return list;
  }, [x, now]);

  if (!x && error && client) return <ClientGate token={client.token} why={error} onDone={onSignedIn!} />;
  if (!x) return error ? <Panel><EmptyState title="Can't show this delivery">{error}</EmptyState></Panel> : <Panel><Skeleton className="h-64 w-full" /></Panel>;

  const b = x.business;
  const clock = (d: string) => new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: b.timezone }).format(new Date(d));
  const failed = ['delivery_failed', 'returned', 'cancelled'].includes(x.status);
  const a = x.arrival;
  // For somebody waiting for it: how it ended, in one line. The client also sees everything before that.
  const last = !client && !x.visit && x.over ? ended(x, clock(x.over.at)) : null;
  const [title, note] =
    x.status === 'delivered' ? ['Delivered', x.deliveredAt ? `${new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: b.timezone }).format(new Date(x.deliveredAt))}, ${clock(x.deliveredAt)}` : 'Thank you.']
    : x.status === 'cancelled' ? ['Cancelled', `Contact ${b.name} if you did not expect this.`]
    : failed ? ["We couldn't deliver it", `${b.name} will contact you about what happens next.`]
    : a && !a.sure ? [`From ${clock(a.from)}`, 'The rider has other deliveries on this trip, so it may be later.']
    : a ? [`${clock(a.from)} to ${clock(a.to)}`, !a.heard ? 'A rough guess for now. It gets better by itself.' : a.before ? 'The time gets better after every delivery.' : a.traffic ? (a.trafficMinutes >= 5 ? `Traffic is adding about ${a.trafficMinutes} minutes.` : 'With the traffic right now.') : 'Our best guess. It gets better as it comes closer.']
    : x.othersFirst ? ['On the way', `The rider may have other deliveries first. The ${x.mapLater ? 'time and a map show' : 'time shows'} here once ${client ? 'it' : 'yours'} is next.`]
    : STAGE[x.status] === 1 ? ['On the way', x.dueBy ? `Expected by ${day(x.dueBy)}.` : 'The time shows here as soon as we know it.']
    : ['Getting ready', x.dueBy ? `Expected by ${day(x.dueBy)}.` : 'It has not left yet.'];
  const who = x.carrier && [x.carrier.driver && `${x.carrier.driver} is bringing it`, x.carrier.vehicleType && VEHICLE[x.carrier.vehicleType] && `by ${VEHICLE[x.carrier.vehicleType]}`, x.carrier.registrationNumber && `(${x.carrier.registrationNumber})`].filter(Boolean).join(' ');

  if (last) {
    return (
      <div className="space-y-4">
        <BusinessHeader business={b}>{x.from ? `Your order from ${x.from}` : `Delivery ${x.number}`}</BusinessHeader>
        <Panel><EmptyState icon={x.status === 'delivered' ? <CheckCircle2 /> : <Undo2 />} title={last}>{x.status !== 'delivered' && `${x.from ?? b.name} will tell you what happens next.`}</EmptyState></Panel>
        <Questions business={b} />
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <BusinessHeader business={b}>{client ? `${x.number}, to ${x.receiver ?? 'your customer'}` : x.from ? `Your order from ${x.from}, ${x.number}` : `Delivery ${x.number}`}</BusinessHeader>
      {error && <Notice tone="warn">No connection right now. This is the last we heard.</Notice>}
      <Panel>
        <div aria-live="polite">
          {a && <p className="text-sm text-muted">Arriving</p>}
          <h1 className="text-3xl font-semibold tracking-tight text-fg">{title}</h1>
          {a?.sure && <p className="mt-1 text-base font-medium text-fg">{a.before ? `${client ? 'It is' : 'You are'} number ${a.before + 1}. ${a.before === 1 ? '1 delivery comes' : `${a.before} deliveries come`} before ${client ? 'it' : 'yours'}.` : client ? 'It is next.' : 'You are next.'}</p>}
          <p className="mt-1 text-sm text-muted">{note}{x.mapLater && !x.othersFirst && ` You can follow the rider on a map here once ${client ? 'it' : 'yours'} is next.`}</p>
        </div>
        <div className="mt-6"><Steps label="Delivery progress" current={STAGE[x.status] ?? 0} finished={x.status === 'delivered'} failed={failed} items={[{ label: 'Getting ready' }, { label: 'On the way' }, { label: 'Delivered' }]} /></div>
      </Panel>
      {x.visit && <DidTheyCome path={`${path}/came`} visit={x.visit} client={!!client} clock={clock} onSaved={() => setVersion(version + 1)} />}
      {x.code && (
        <Panel title={client ? 'Delivery code' : 'Your delivery code'}>
          <p className="font-mono text-4xl font-semibold tracking-[0.3em] text-fg">{x.code}</p>
          <p className="mt-2 text-sm text-muted">{client ? 'Send it to your customer. They say it to the rider only when the goods are in their hands.' : 'Say it to the rider only when the goods are in your hands. Nobody else needs it, and we never call to ask for it.'}</p>
        </Panel>
      )}
      {client && x.mayShare && !['delivered', 'returned', 'cancelled'].includes(x.status) && <ShareWithCustomer {...client} name={x.receiver ?? null} className="w-full" />}
      {x.ready && x.status !== 'cancelled' && <AreYouReady path={`${path}/ready`} ready={x.ready} dueBy={x.dueBy} zone={b.timezone} code={!!x.code} client={!!client} onSaved={() => setVersion(version + 1)} />}
      {x.position && (
        <Panel pad={false}>
          <div className="h-80 sm:h-96"><PublicMap gentle country={b.country} motion={!calm} pins={pins} trail={x.route && ahead(x.route, x.position)} /></div>
          <p className="px-4 py-3 text-xs text-muted">Seen here {ago(x.position.seenAt)}. It moves by itself; no need to reload.</p>
        </Panel>
      )}
      {x.regular && <Regular key={String(x.regular.on)} path={`${path}/regular`} regular={x.regular} onSaved={() => setVersion(version + 1)} />}
      {who && <Panel><p className="text-sm text-fg">{who}.</p></Panel>}
      {!!x.steps?.length && <Panel title="What happened"><Timeline items={x.steps.map((t, i) => ({ id: String(i), status: /^Delivered/.test(t.text) ? 'delivered' : /^(Couldn't|Brought|Cancelled)/.test(t.text) ? 'delivery_failed' : 'in_transit', label: t.text, at: when(t.at, b.timezone) }))} /></Panel>}
      <Questions business={b} />
    </div>
  );
}

/** "Your order has been delivered at 2:14pm" */
function ended(x: Tracked, at: string) {
  const time = at.replace(' ', '');
  switch (x.status) {
    case 'delivered': return `Your order has been delivered at ${time}`;
    case 'returned': return 'Your order went back to the sender';
    case 'cancelled': return 'This delivery was cancelled';
    default: return `We couldn't deliver your order at ${time}`;
  }
}

function Questions({ business: b }: { business: Tracked['business'] }) {
  if (!b.phone && !b.email) return null;
  return (
    <Panel title="Questions?">
      <p className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {b.phone && <a href={`tel:${b.phone}`} className="inline-flex items-center gap-2 font-medium text-fg hover:underline"><Phone className="h-4 w-4 text-muted" />{b.phone}</a>}
        {b.email && <a href={`mailto:${b.email}`} className="inline-flex items-center gap-2 font-medium text-fg hover:underline"><Mail className="h-4 w-4 text-muted" />{b.email}</a>}
      </p>
    </Panel>
  );
}
