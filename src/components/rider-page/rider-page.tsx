/**
 * A rider's day on their phone: what they carry in the order of their route, the cash they hold, and what is done. Opens one delivery at a time
 * inside the same page, because without network no other page can be loaded. What they do then is kept on the phone (lib/offline.ts).
 */
'use client';
import { ArrowLeft, Navigation, Phone } from 'lucide-react';
import { useCallback, useState } from 'react';
import { BusinessHeader } from '@/components/client-page/business-header';
import type { ConsentWords } from '@/components/consent/consent-box';
import { checkedOn, doneOn, Opened, OneDelivery, ReceiverAnswer, SAVED } from '@/components/shipments/delivery-link';
import { Ask, Question, RoadHelp } from '@/components/shipments/road-help';
import { SharePosition } from '@/components/shipments/share-position';
import { statusWords } from '@/components/shipments/types';
import { Badge, Button, EmptyState, Fact, Facts, LinkButton, Notice, Panel, Skeleton } from '@/components/ui';
import { addressLine, clock, exactMoney } from '@/lib/format';
import { useKept, useOffline, useSaved, useToken } from '@/lib/offline';
import { KeptPanel } from './kept-panel';
import { Locked, PhoneGate } from './phone-gate';

interface Day {
  rider: string;
  business: string;
  logoUrl: string | null;
  brandColor: string | null;
  office: { phone: string | null; country: string };
  currency: string;
  consent: ConsentWords | null;
  /** Cash still with them. */
  holds: number;
  /** What they earned, when they are paid for each delivery. */
  pay: { today: number; owed: number } | null;
  /** `key` opens this one: /delivery-links/<key>. */
  deliveries: (Opened & { key: string; /** About when they are there. The API gives the list in the best order to go. */ arrivesAt?: string | null })[];
  done: { number: string; receiver: string | null; at: string }[];
}
const isLocked = (x: Day | Locked): x is Locked => !!(x as Locked).phone;
const ON_ROAD = ['dispatched', 'in_transit', 'delivery_failed'];

/** The phone's own map app, by the place on the map or else by the words. */
const directions = (a: NonNullable<Opened['shipment']['destinationAddress']>) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(a.latitude != null && a.longitude != null ? `${a.latitude},${a.longitude}` : addressLine(a))}`;

export function RiderPage() {
  const token = useToken();
  const path = `/rider-page/${token}`;
  useOffline('/r/');
  const { got, error, reload } = useSaved<Day | Locked>(path);
  const again = useCallback(() => void reload(), [reload]);
  const box = useKept(again);
  const [key, setKey] = useState('');
  const [said, setSaid] = useState<{ title: string; text: string }>();
  const [heard, setHeard] = useState<(Ask & { key?: string }) | null>();
  const [answered, setAnswered] = useState('');

  if (!got) return <Panel>{error ? <EmptyState title="Can't open your deliveries" action={<Button variant="secondary" onClick={again}>Try again</Button>}>{error}</EmptyState> : <Skeleton className="h-40 w-full" />}</Panel>;
  const x = got.data;
  if (isLocked(x)) return <PhoneGate token={token} x={x} onDone={reload}><KeptPanel {...box} /></PhoneGate>;
  const open = x.deliveries.find((d) => d.key === key);
  const isKept = (d: { key: string }) => doneOn(box.kept, `/delivery-links/${d.key}`);
  const todo = x.deliveries.filter((d) => !isKept(d)), saved = x.deliveries.filter(isKept);
  const road = todo.find((d) => ON_ROAD.includes(d.shipment.status));
  const first = x.deliveries.find((d) => d.ask);
  const ask = heard === undefined ? (first?.ask ? { ...first.ask, key: first.key } : null) : heard;
  const go = (to: string) => { setKey(to); setSaid(undefined); window.scrollTo(0, 0); };

  const share = <SharePosition path={path} consent={x.consent} agreeAt={`${path}/agree`} onAgreed={reload} onAsk={setHeard} />;

  return (
    <div className="space-y-4">
      <BusinessHeader business={{ name: x.business, logoUrl: x.logoUrl, brandColor: x.brandColor }}>{x.rider}, {todo.length ? `${todo.length} to deliver` : 'nothing left to deliver'}</BusinessHeader>
      {!got.fresh && <Notice tone="warn" title="No network">Go on working: what you do is saved on this phone. This list is from {clock(new Date(got.at).toISOString())}.</Notice>}
      <KeptPanel {...box} />
      {said && <Notice tone="ok" title={said.title}>{said.text}</Notice>}
      {ask?.key && ask.id !== answered && <Question key={ask.id} path={`/delivery-links/${ask.key}`} ask={ask} onAnswered={() => setAnswered(ask.id)} />}
      {/* Stays there while a delivery is open: it stops sending when it is gone. */}
      {road && !x.consent && <div hidden={!!open}>{share}</div>}
      {open ? (
        <>
          <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => go('')}>All my deliveries</Button>
          <OneDelivery key={open.key} path={`/delivery-links/${open.key}`} got={open} kept={isKept(open)} checked={checkedOn(box.kept, `/delivery-links/${open.key}`, open)} onDone={(d) => { go(''); setSaid(d === SAVED ? undefined : { ...d, title: `${open.shipment.number}: ${d.title.toLowerCase()}` }); void reload(); }} />
        </>
      ) : (
        <>
          {todo.map((d, i) => <Row key={d.key} d={d} n={todo.length > 1 ? i + 1 : undefined} onOpen={() => go(d.key)} />)}
          {!todo.length && <Panel><EmptyState title={saved.length ? 'All done here' : 'Nothing to deliver'}>{saved.length ? 'Find some network so Atlas gets what you saved.' : 'New deliveries show here by themselves.'}</EmptyState></Panel>}
          {x.holds > 0 && <Panel title="Cash with you"><p className="text-2xl font-semibold tabular-nums text-fg">{exactMoney(x.holds, x.currency)}</p><p className="mt-1 text-sm text-muted">Give it in at the office. What waits on this phone is not in it yet.</p></Panel>}
          {x.pay && <Panel title="What you earned"><Facts><Fact label="Today">{exactMoney(x.pay.today, x.currency)}</Fact><Fact label="Not paid to you yet">{exactMoney(x.pay.owed, x.currency)}</Fact></Facts></Panel>}
          {/* The work comes first; asking needs network. */}
          {road && x.consent && got.fresh && share}
          {road && <RoadHelp path={`/delivery-links/${road.key}`} office={x.office} />}
          {!!x.done.length && (
            <Panel title={`Done today (${x.done.length})`}>
              <ul className="space-y-2 text-sm">{x.done.map((d) => <li key={d.number} className="flex justify-between gap-3"><span className="min-w-0 truncate text-fg">{d.receiver ?? d.number}</span><span className="shrink-0 text-muted">{clock(d.at)}</span></li>)}</ul>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}

function Row({ d, n, onOpen }: { d: Day['deliveries'][number]; /** Which one to go to first. */ n?: number; onOpen: () => void }) {
  const { shipment: s, collect } = d;
  return (
    <Panel title={`${n ? `${n}. ` : ''}${s.receiverName ?? s.number}`} action={<Badge status={s.status}>{statusWords(s.status)}</Badge>}>
      {s.destinationAddress && <p className="text-sm text-fg">{addressLine(s.destinationAddress)}</p>}
      {d.arrivesAt && <p className="mt-1 text-sm font-medium text-fg">About {clock(d.arrivesAt, d.timezone)}</p>}
      <p className="mt-1 text-sm text-muted">{s.number} · {d.lines.map((l) => `${l.loaded ?? l.planned} ${l.product ?? 'item'}`).join(', ')}</p>
      {collect && <p className="mt-2 text-sm font-semibold text-fg">Collect {exactMoney(collect.amount, collect.currency)}</p>}
      {d.answer && d.answer.is !== 'yes' && <div className="mt-3"><ReceiverAnswer says={d.answer} zone={d.timezone} /></div>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button className="flex-1" onClick={onOpen}>Open</Button>
        {s.receiverPhone && <LinkButton href={`tel:${s.receiverPhone}`} icon={<Phone className="h-4 w-4" />}>Call</LinkButton>}
        {s.destinationAddress && <LinkButton href={directions(s.destinationAddress)} target="_blank" rel="noopener" icon={<Navigation className="h-4 w-4" />}>Directions</LinkButton>}
      </div>
    </Panel>
  );
}
