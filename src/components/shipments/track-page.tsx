/** What a receiver sees of their delivery: when it comes, where it is, and who to call. No session here; the token is the key. */
'use client';
import { Copy, Mail, MessageCircle, Phone, Share2 } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { ahead, useLive } from '@/components/command/data';
import { GoalPin, MovingPin, VehiclePin } from '@/components/map/icons';
import { PublicMap } from '@/components/map/lazy';
import type { Pin } from '@/components/map/map-view';
import { Button, EmptyState, Input, LinkButton, Notice, Panel, Skeleton, Steps, Switch, TextLink, useToast } from '@/components/ui';
import { DEFAULT_BRAND } from '@/lib/appearance';
import { api } from '@/lib/api';
import { ago, day } from '@/lib/format';
import { useSave } from '@/lib/records';
import { AreYouReady, Ready } from './are-you-ready';

interface Tracked {
  business: { name: string; logoUrl: string | null; brandColor: string | null; phone: string | null; email: string | null; timezone: string; country: string };
  number: string;
  status: string;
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
  position: { latitude: number; longitude: number; heading: number | null; seenAt: string } | null;
  destination: { latitude: number; longitude: number } | null;
  route: [number, number][] | null;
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
      <Switch checked={on} disabled={busy} onChange={change} label={`Message me every ${regular.every} minutes`} help="Where it is and when it arrives, until it is there. This page always shows it too." />
    </Panel>
  );
}

/** Their word against the rider's, in one tap. */
function DidTheyCome({ path, visit, clock, onSaved }: { path: string; visit: NonNullable<Tracked['visit']>; clock: (d: string) => string; onSaved: () => void }) {
  const { busy, error, run } = useSave();
  const say = (came: boolean) => run(async () => { await api(path, { method: 'POST', body: { came } }); onSaved(); });
  return (
    <Panel title="Did the rider come?">
      <p className="text-sm text-fg">The rider told us at {clock(visit.at)}: “{visit.reason}”.</p>
      {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      {visit.came === null
        ? <div className="mt-4 grid grid-cols-2 gap-3"><Button size="lg" variant="secondary" disabled={busy} onClick={() => say(true)}>Yes, they came</Button><Button size="lg" variant="secondary" disabled={busy} onClick={() => say(false)}>No, nobody came</Button></div>
        : <p role="status" className="mt-2 text-sm text-muted">{visit.came ? 'Thank you. You said the rider came.' : 'Thank you for telling us. The office looks into it.'}</p>}
    </Panel>
  );
}

/** For the client: a page to send to whoever asks where it is. Another address than the receiver's, because that one has the code on it. */
function ShareTracking({ path }: { path: string }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [url, setUrl] = useState('');
  const words = `Follow the delivery here: ${url}`;
  const copy = () => navigator.clipboard?.writeText(url).then(() => toast('Copied.'), () => toast('Copy it by hand from the box.', 'bad'));
  return (
    <div className="mb-4 space-y-3">
      {!url ? <Button variant="secondary" className="w-full" busy={busy} icon={<Share2 aria-hidden className="h-4 w-4" />} onClick={() => run(async () => setUrl((await api<{ url: string }>(path, { method: 'POST' })).url))}>Share tracking</Button> : (
        <Panel title="Send this to whoever asks">
          <p className="text-sm text-muted">They see where it is and when it arrives. Not the delivery code, not your other deliveries.</p>
          <div className="mt-3"><Input aria-label="The link" readOnly value={url} onFocus={(e) => e.target.select()} /></div>
          <div className="mt-3 flex flex-wrap gap-2">
            <LinkButton variant="primary" href={`https://wa.me/?text=${encodeURIComponent(words)}`} target="_blank" rel="noopener" icon={<MessageCircle aria-hidden className="h-4 w-4" />}>WhatsApp</LinkButton>
            <Button variant="secondary" icon={<Copy aria-hidden className="h-4 w-4" />} onClick={copy}>Copy</Button>
          </div>
        </Panel>
      )}
      {error && <Notice>{error}</Notice>}
    </div>
  );
}

/** The receiver's own page. */
export function TrackPage() {
  return <Tracking path={`/track/${useParams<{ token: string }>().token}`} />;
}
/** The same for whoever sent it, from their page (/s/<token>). */
export function SenderTrackPage() {
  const { token, id } = useParams<{ token: string; id: string }>();
  return <><p className="mb-4 text-sm"><TextLink href={`/s/${token}`}>All your deliveries</TextLink></p><ShareTracking path={`/client-page/${token}/deliveries/${id}/share`} /><Tracking path={`/client-page/${token}/deliveries/${id}`} /></>;
}

function Tracking({ path }: { path: string }) {
  const [version, setVersion] = useState(0);
  const { data: x, error } = useLive<Tracked>(path, 10, version);
  const calm = useSyncExternalStore(() => () => {}, still, () => true);
  const brand = x?.business.brandColor;
  useEffect(() => {
    if (x) document.documentElement.style.setProperty('--brand', brand ?? DEFAULT_BRAND);
  }, [x, brand]);
  const pins = useMemo(() => {
    const list: Pin[] = [];
    if (x?.destination) list.push({ id: 'goal', lat: x.destination.latitude, lng: x.destination.longitude, label: 'Where it is delivered', node: <GoalPin />, z: 1 });
    if (x?.position) {
      const { latitude, longitude, heading, seenAt } = x.position;
      const type = x.carrier?.vehicleType ?? 'truck';
      list.push({ id: 'vehicle', lat: latitude, lng: longitude, heading, seenAt, label: 'Your delivery', z: 2, node: heading === null ? <VehiclePin type={type} state="on_road" selected /> : <MovingPin type={type} state="on_road" selected /> });
    }
    return list;
  }, [x]);

  if (!x) return error ? <Panel><EmptyState title="Can't show this delivery">{error}</EmptyState></Panel> : <Panel><Skeleton className="h-64 w-full" /></Panel>;

  const b = x.business;
  const clock = (d: string) => new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: b.timezone }).format(new Date(d));
  const failed = ['delivery_failed', 'returned', 'cancelled'].includes(x.status);
  const a = x.arrival;
  const [title, note] =
    x.status === 'delivered' ? ['Delivered', x.deliveredAt ? `${new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: b.timezone }).format(new Date(x.deliveredAt))}, ${clock(x.deliveredAt)}` : 'Thank you.']
    : x.status === 'cancelled' ? ['Cancelled', `Contact ${b.name} if you did not expect this.`]
    : failed ? ["We couldn't deliver it", `${b.name} will contact you about what happens next.`]
    : a && !a.sure ? [`From ${clock(a.from)}`, 'The rider has other deliveries on this trip, so it may be later.']
    : a ? [`${clock(a.from)} to ${clock(a.to)}`, !a.heard ? 'A rough guess: the phone of the rider is silent right now.' : a.before ? 'The time gets better after every delivery.' : a.traffic ? (a.trafficMinutes >= 5 ? `Traffic is adding about ${a.trafficMinutes} minutes.` : 'With the traffic right now.') : 'Our best guess. It gets better as it comes closer.']
    : STAGE[x.status] === 1 ? ['On the way', x.dueBy ? `Expected by ${day(x.dueBy)}.` : 'The time shows here as soon as we know it.']
    : ['Getting ready', x.dueBy ? `Expected by ${day(x.dueBy)}.` : 'It has not left yet.'];
  const who = x.carrier && [x.carrier.driver && `${x.carrier.driver} is bringing it`, x.carrier.vehicleType && VEHICLE[x.carrier.vehicleType] && `by ${VEHICLE[x.carrier.vehicleType]}`, x.carrier.registrationNumber && `(${x.carrier.registrationNumber})`].filter(Boolean).join(' ');

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3">
        {/* The business's own logo, from wherever they keep it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {b.logoUrl ? <img src={b.logoUrl} alt="" className="h-10 w-10 rounded-ctl object-contain" /> : <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-ctl bg-brand font-semibold text-brand-fg">{b.name.slice(0, 1)}</span>}
        <div className="min-w-0"><p className="truncate font-semibold text-fg">{b.name}</p><p className="text-sm text-muted">Delivery {x.number}</p></div>
      </header>
      {error && <Notice tone="warn">No connection right now. This is the last we heard.</Notice>}
      <Panel>
        <div aria-live="polite">
          {a && <p className="text-sm text-muted">Arriving</p>}
          <h1 className="text-3xl font-semibold tracking-tight text-fg">{title}</h1>
          {a?.sure && <p className="mt-1 text-base font-medium text-fg">{a.before ? `You are number ${a.before + 1}. ${a.before === 1 ? '1 delivery comes' : `${a.before} deliveries come`} before yours.` : 'You are next.'}</p>}
          <p className="mt-1 text-sm text-muted">{note}</p>
        </div>
        <div className="mt-6"><Steps label="Delivery progress" current={STAGE[x.status] ?? 0} finished={x.status === 'delivered'} failed={failed} items={[{ label: 'Getting ready' }, { label: 'On the way' }, { label: 'Delivered' }]} /></div>
      </Panel>
      {x.visit && <DidTheyCome path={`${path}/came`} visit={x.visit} clock={clock} onSaved={() => setVersion(version + 1)} />}
      {x.code && (
        <Panel title="Your delivery code">
          <p className="font-mono text-4xl font-semibold tracking-[0.3em] text-fg">{x.code}</p>
          <p className="mt-2 text-sm text-muted">Say it to the rider only when the goods are in your hands. Nobody else needs it, and we never call to ask for it.</p>
        </Panel>
      )}
      {x.ready && x.status !== 'cancelled' && <AreYouReady path={`${path}/ready`} ready={x.ready} dueBy={x.dueBy} zone={b.timezone} code={!!x.code} onSaved={() => setVersion(version + 1)} />}
      {x.position && (
        <Panel pad={false}>
          <div className="h-80 sm:h-96"><PublicMap gentle country={b.country} motion={!calm} pins={pins} trail={x.route && ahead(x.route, x.position)} /></div>
          <p className="px-4 py-3 text-xs text-muted">Seen here {ago(x.position.seenAt)}. It moves by itself; no need to reload.</p>
        </Panel>
      )}
      {x.regular && <Regular key={String(x.regular.on)} path={`${path}/regular`} regular={x.regular} onSaved={() => setVersion(version + 1)} />}
      {who && <Panel><p className="text-sm text-fg">{who}.</p></Panel>}
      {(b.phone || b.email) && (
        <Panel title="Questions?">
          <p className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {b.phone && <a href={`tel:${b.phone}`} className="inline-flex items-center gap-2 font-medium text-fg hover:underline"><Phone className="h-4 w-4 text-muted" />{b.phone}</a>}
            {b.email && <a href={`mailto:${b.email}`} className="inline-flex items-center gap-2 font-medium text-fg hover:underline"><Mail className="h-4 w-4 text-muted" />{b.email}</a>}
          </p>
        </Panel>
      )}
    </div>
  );
}
