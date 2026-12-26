/** The vehicles in the command center: the list, and the card of the one that is picked. */
'use client';
import { ExternalLink, MessageCircle, Navigation, Phone, ScrollText, Truck, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { STATES, VEHICLE_ICON } from '@/components/map/icons';
import { Badge, Button, EmptyState, Notice, QuickFilters, SearchBox, Skeleton, TextLink } from '@/components/ui';
import { ago, day, isHidden } from '@/lib/format';
import { useSession } from '@/lib/session';
import { amount, FleetItem, freshness, inTrouble, driverOf, nameOf, outWith, typeOf, span, Trip } from './data';

/** What to know about it in one line: why it needs attention, or how far it still has to go. */
function news(i: FleetItem) {
  if (i.state === 'sos') return 'The driver asked for help';
  if (i.state === 'problem') return 'The driver reported a breakdown or an accident';
  if (i.state === 'failed') return 'The delivery failed and the goods are still on it';
  if (i.state === 'stopped' && i.stoppedSince) return `Standing still ${ago(i.stoppedSince).replace(' ago', '')}`;
  if (i.state === 'silent') return i.position ? `Last heard ${ago(i.position.seenAt)}` : "The driver isn't sharing a position";
  const x = outWith(i);
  const late = i.trip ? 'It should have been there already' : 'It is past its delivery date';
  if (x?.minutesLeft != null) return `${x.kmLeft} km left, about ${span(x.minutesLeft)}${i.state === 'late' ? `. ${late}` : ''}`;
  if (i.state === 'late') return late;
  if (i.trip?.status === 'boarding') return 'Passengers are getting on';
  return null;
}

export function VehicleList({ items, loading, error, picked, onPick, dropping, over }: {
  items: FleetItem[];
  loading: boolean;
  error: string;
  picked: string | null;
  onPick: (id: string) => void;
  /** A shipment is being carried: free vehicles light up. */
  dropping: boolean;
  over: string | null;
}) {
  const { moduleOn } = useSession();
  const own = moduleOn('fleet'), trips = !moduleOn('shipments');
  const [q, setQ] = useState('');
  const [show, setShow] = useState('');
  const groups: Record<string, (i: FleetItem) => boolean> = { '': () => true, trouble: inTrouble, road: (i) => ['sos', 'problem', 'failed', 'late', 'stopped', 'silent', 'on_road'].includes(i.state), free: (i) => i.state === 'free' };
  const count = (k: string) => items.filter(groups[k]).length;
  const found = items.filter((i) => groups[show](i) && (!q || `${nameOf(i)} ${driverOf(i)?.name ?? ''} ${outWith(i)?.number ?? ''} ${outWith(i)?.destination.name ?? ''}`.toLowerCase().includes(q.toLowerCase())));

  if (loading) return <div className="space-y-2 p-3">{[1, 2, 3].map((k) => <Skeleton key={k} className="h-14 w-full" />)}</div>;
  if (!items.length) return error ? <div className="p-3"><Notice>{error}</Notice></div> : own ? <EmptyState title="No vehicles yet">Vehicles you add show here and on the map.</EmptyState> : <EmptyState title="Nothing on the road">A delivery shows here and on the map from the moment it leaves.</EmptyState>;
  return (
    <div className="flex h-full flex-col">
      {items.length > 8 && <div className="flex px-3 pb-2.5"><SearchBox value={q} onChange={setQ} placeholder={trips ? 'Vehicle, driver or trip' : 'Vehicle, driver or shipment'} /></div>}
      <QuickFilters value={show} onChange={setShow} items={[
        { value: '', label: 'All', count: count('') },
        { value: 'trouble', label: 'Need attention', count: count('trouble'), tone: 'warn' },
        { value: 'road', label: 'On the road', count: count('road') },
        ...(own ? [{ value: 'free', label: 'Free', count: count('free') }] : []),
      ]} />
      {error && <div className="px-3 pb-2"><Notice tone="warn">{error}</Notice></div>}
      <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto border-t border-line">
        {!found.length && <li className="p-6 text-center text-sm text-muted">No vehicles match.</li>}
        {found.map((i) => {
          const I = VEHICLE_ICON[typeOf(i)] ?? Truck;
          const { label, tone } = STATES[i.state];
          const free = i.state === 'free';
          const line = news(i);
          return (
            <li key={i.id} data-drop={free ? i.id : undefined} className={`transition ${dropping ? (free ? (over === i.id ? 'bg-brand-soft ring-2 ring-inset ring-brand' : 'bg-brand-soft/50') : 'opacity-40') : ''}`}>
              <button type="button" aria-pressed={picked === i.id} onClick={() => onPick(i.id)} className={`flex w-full items-start gap-3 px-3.5 py-2.5 text-left outline-none transition hover:bg-surface-2 focus-visible:bg-surface-2 ${picked === i.id ? 'bg-surface-2' : ''}`}>
                <I className={`mt-0.5 h-4 w-4 shrink-0 ${inTrouble(i) ? 'text-warn' : 'text-muted'}`} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-fg">{nameOf(i)}</span>
                    <Badge tone={tone === 'brand' ? undefined : tone}>{label}</Badge>
                  </span>
                  {(driverOf(i) || outWith(i)) && <span className="mt-0.5 block truncate text-xs text-muted">{[driverOf(i)?.name === nameOf(i) ? null : driverOf(i)?.name, outWith(i)?.number, outWith(i)?.destination.name].filter(Boolean).join(' · ')}</span>}
                  {line && <span className={`mt-0.5 block truncate text-xs ${inTrouble(i) ? 'text-warn' : 'text-fg'}`}>{line}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The picked vehicle, over the map. `big` is for a TV across the room. */
export function VehicleCard({ item: i, trip, onClose, big, following, onFollow, onWrite, onStory }: { onWrite?: () => void; onStory?: () => void; item: FleetItem; trip?: Trip; onClose?: () => void; big?: boolean; following?: boolean; onFollow?: () => void }) {
  const s = useSession();
  const x = outWith(i);
  const load = i.shipment, bus = i.trip;
  const line = news(i);
  const goods = trip?.goods ?? [];
  const who = driverOf(i);
  const arrives = x?.arrivesAt ? new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone: s.branding.timezone }).format(new Date(x.arrivesAt)) : null;
  const I = VEHICLE_ICON[typeOf(i)] ?? Truck;
  // While the map drives along, only what fits in one line: the street is what counts.
  if (following)
    return (
      <section aria-label={nameOf(i)} className="panel solid flex max-w-full items-center gap-3 p-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ctl bg-brand text-brand-fg"><I className="h-5 w-5" /></span>
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-fg">{[...new Set([nameOf(i), driverOf(i)?.name])].filter(Boolean).join(' · ')}</h2>
          <p className="truncate text-xs text-muted">{arrives ? `Arrives about ${arrives}, ${x!.kmLeft} km left` : (line ?? STATES[i.state].label)}</p>
        </div>
        <Button size="sm" variant="secondary" onClick={onFollow}>Stop following</Button>
      </section>
    );
  return (
    <section aria-label={nameOf(i)} className={`panel solid rise w-full ${big ? 'max-w-2xl p-6' : 'max-w-sm p-4'}`}>
      <header className="flex items-center gap-3">
        <span className={`flex shrink-0 items-center justify-center rounded-ctl bg-brand text-brand-fg ${big ? 'h-14 w-14' : 'h-9 w-9'}`}><I className={big ? 'h-7 w-7' : 'h-5 w-5'} /></span>
        <h2 className={`min-w-0 flex-1 truncate font-semibold tracking-tight text-fg ${big ? 'text-3xl' : 'text-base'}`}>{nameOf(i)}</h2>
        <span className={big ? 'origin-right scale-150' : ''}><Badge tone={STATES[i.state].tone === 'brand' ? undefined : (STATES[i.state].tone as 'ok')}>{STATES[i.state].label}</Badge></span>
        {onClose && <button type="button" onClick={onClose} aria-label="Close" className="rounded-ctl p-1 text-muted outline-none hover:bg-surface-2 hover:text-fg focus-visible:ring-2 focus-visible:ring-brand"><X className="h-4 w-4" /></button>}
      </header>
      {line && <p className={`mt-3 ${big ? 'text-xl' : 'text-sm'} ${inTrouble(i) ? 'font-medium text-warn' : 'text-fg'}`}>{line}.</p>}
      {x && (
        <p className={`mt-1.5 text-muted ${big ? 'text-lg' : 'text-sm'}`}>
          {[x.number, load?.receiver, bus && `${bus.passengers} ${bus.passengers === 1 ? 'passenger' : 'passengers'}`, x.destination.name].filter(Boolean).join(' · ')}{load?.dueBy ? `. Due ${day(load.dueBy)}` : ''}
        </p>
      )}
      {!big && (
        <>
          {(arrives || goods.length > 0) && (
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-line pt-3 text-sm">
              {arrives && <><dt className="text-muted">Arrives</dt><dd className="text-fg"><span className="font-semibold tabular-nums">about {arrives}</span><span className="block text-xs text-muted">{x!.traffic ? (trip?.trafficMinutes ? `${trip.trafficMinutes} min of it is traffic` : 'With the traffic right now') : 'A rough guess, traffic not counted'}</span></dd></>}
              {goods.length > 0 && <><dt className="text-muted">Goods</dt><dd className="text-fg">{goods.slice(0, 3).map((g) => `${amount(g)}`).join(', ')}{goods.length > 3 && ` and ${goods.length - 3} more`}</dd></>}
            </dl>
          )}
          <p className={`mt-1.5 text-xs ${i.position && freshness(i.position.seenAt) === 'late' ? 'text-warn' : 'text-muted'}`}>{i.position ? `Seen here ${ago(i.position.seenAt)}` : 'Not on the map yet. It shows once a driver shares their position from their link.'}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            {onFollow && <Button size="sm" icon={<Navigation className="h-3.5 w-3.5" />} onClick={onFollow}>Follow</Button>}
            {onWrite && <Button size="sm" variant="secondary" icon={<MessageCircle className="h-3.5 w-3.5" />} onClick={onWrite}>Message</Button>}
            {onStory && <Button size="sm" variant="secondary" icon={<ScrollText className="h-3.5 w-3.5" />} onClick={onStory}>Full story</Button>}
            {who && (!who.phone || isHidden(who.phone)) && <span className="font-medium text-fg">{who.name}</span>}
            {who?.phone && !isHidden(who.phone) && <a href={`tel:${who.phone}`} className="inline-flex items-center gap-1.5 font-medium text-fg hover:underline"><Phone className="h-3.5 w-3.5 text-muted" />{who.name}</a>}
            {load && !onStory && s.can('shipments.view') && <TextLink href={`/shipments/${load.id}`}>Open the shipment</TextLink>}
            {bus && <TextLink href={`/trips/${bus.id}`}>Open the trip</TextLink>}
            {i.vehicle && <Link href={`/vehicles/${i.vehicle.id}`} className="inline-flex items-center gap-1.5 text-muted hover:text-fg"><ExternalLink className="h-3.5 w-3.5" />Vehicle</Link>}
          </div>
        </>
      )}
    </section>
  );
}
