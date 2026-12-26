/**
 * Command center: the fleet on one map, with panels people arrange themselves. The theme decides how it starts:
 * panels side by side, or floating over a map that fills the screen (src/components/command/layout.ts).
 * Vehicles that need attention come first. A waiting shipment dropped on a free vehicle opens the assign form.
 */
'use client';
import { Bell, CircleAlert, Clock, Hash, LayoutGrid, Map as MapIcon, MapPinned, Maximize, MessageCircle, Minimize, PackageOpen, RotateCcw, Rewind, Truck, Tv as TvIcon, UserRound, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AssignDialog } from '@/components/shipments/shipment-actions';
import { Shipment } from '@/components/shipments/types';
import { age, ahead, behind, FleetItem, freshness, inTrouble, moves, outWith, span, Trip, MapPlace, nameOf, troubleFirst, useLive, useNow, withQuery } from '@/components/command/data';
import { PanelId, USUAL, useLayout } from '@/components/command/layout';
import { Alerts, Drivers, Numbers, useFigures, Waiting } from '@/components/command/panels';
import { Held, usePickUp } from '@/components/command/pick-up';
import { useReplay } from '@/components/command/replay';
import { MessageDialog } from '@/components/command/message-dialog';
import { Attention, AttentionList, HandleDialog, Next, OnHandle, SosBar, useAttention, Writing } from '@/components/command/road';
import { StoryDrawer } from '@/components/command/story';
import { Zone, ZonePin, ZonesDrawer } from '@/components/command/zones';
import { Tv } from '@/components/command/tv';
import { VehicleCard, VehicleList } from '@/components/command/vehicles';
import { GoalPin, MovingPin, PlacePin, STATES, VehiclePin } from '@/components/map/icons';
import { MapView } from '@/components/map/lazy';
import type { Pin, Place } from '@/components/map/map-view';
import { Board, BoardPanel, Button, Checkbox, Confirm, Menu, MenuItem, Notice, PageHeader, Skeleton, Tabs, useToast } from '@/components/ui';
import { add, covers, remove } from '@/lib/board';
import { useSession } from '@/lib/session';

const NO_ITEMS: FleetItem[] = [];

function useWide() {
  const [wide, setWide] = useState(() => typeof window === 'undefined' || window.matchMedia('(min-width: 768px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
}

export default function CommandCenterPage() {
  const s = useSession();
  return (
    <>
      <PageHeader title="Command center" subtitle={!s.moduleOn('fleet') ? 'Your deliveries, live' : s.moduleOn('shipments') ? 'Your vehicles and deliveries, live' : 'Your vehicles, live'} />
      {/* Each theme has its own layout, so changing the theme starts afresh. */}
      <CommandCenter key={s.branding.theme} />
    </>
  );
}

function CommandCenter() {
  const s = useSession();
  const now = useNow(5_000);
  const toast = useToast();
  const wide = useWide();
  const [version, setVersion] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [focus, setFocus] = useState<Place | null>(null);
  const [fit, setFit] = useState(0);
  const [replaying, setReplaying] = useState(false);
  const [tv, setTv] = useState(false);
  const [full, setFull] = useState(false);
  const [following, setFollowing] = useState(false);
  const [assign, setAssign] = useState<{ shipment: Shipment; to?: { id: string; label: string } } | null>(null);
  const [asking, setAsking] = useState<'start' | 'clear' | null>(null);
  const [tab, setTab] = useState<PanelId>('attention');
  const [writing, setWriting] = useState<Writing | null>(null);
  const [handling, setHandling] = useState<Attention | null>(null);
  const [story, setStory] = useState<string | null>(null);
  const [zoning, setZoning] = useState(false);

  // ------------------------------------------------ what this person may see
  const seesShipments = s.moduleOn('shipments') && s.can('shipments.view');
  const mayAssign = seesShipments && s.can('shipments.assign');
  const onWrite = seesShipments && s.can('messages.send') ? setWriting : undefined;
  const seesTrips = s.moduleOn('passengers') && s.can('passengers.view');
  const onHandle: OnHandle = (a) => ((a.tripId ? seesTrips && s.can('passengers.run') : seesShipments && s.can('road.handle')) ? () => setHandling(a) : undefined);
  /** Something of theirs is on the road: goods or passengers. */
  const road = s.moduleOn('shipments') || s.moduleOn('passengers');
  const mayDrop = mayAssign && s.can('drivers.view');
  const allowed: PanelId[] = ['map', ...(road ? (['attention'] as const) : []), 'vehicles', 'numbers', ...(seesShipments ? (['waiting', 'next'] as const) : []), ...(s.moduleOn('alerts') && s.can('alerts.view') ? (['alerts'] as const) : []), ...(s.can('drivers.view') ? (['drivers'] as const) : [])];
  const layout = useLayout(s.branding.theme, allowed);
  const floating = layout.kind === 'floating';
  const choices = allowed.filter((id) => id !== 'map' || !floating);

  const fleet = useLive<{ items: FleetItem[] }>(withQuery('/fleet-map', { branchId: s.branchId }), following ? 5 : 10, version);
  const places = useLive<{ data: MapPlace[] }>(s.moduleOn('locations') && s.can('locations.view') ? withQuery('/locations/map', { branchId: s.branchId }) : null, 300).data?.data;
  const attention = useAttention(road, version);
  const zones = useLive<{ data: Zone[] }>(s.moduleOn('shipments') ? '/map-zones' : null, 300, version).data?.data;
  const figures = useFigures(fleet.data?.items, version, attention.data?.data.length);
  const items = useMemo(() => (fleet.data ? troubleFirst(fleet.data.items) : NO_ITEMS), [fleet.data]);
  const picking = items.find((i) => i.id === picked);
  const trip = useLive<Trip>(seesShipments && picking?.shipment ? `/fleet-map/trips/${picking.shipment.id}` : picking?.trip ? `/bus-trips/${picking.trip.id}/way` : null, 60, version).data;

  // ------------------------------------------------ picking a vehicle, dropping a shipment on one
  const pickItem = useCallback((id: string) => {
    setFollowing(false);
    setPicked((was) => (was === id ? null : id));
    const p = items.find((i) => i.id === id)?.position;
    if (p) setFocus({ lat: p.latitude, lng: p.longitude });
  }, [items]);
  /** Always picks it, also when it is picked already. */
  const show = useCallback((id: string) => { if (id !== picked) pickItem(id); }, [picked, pickItem]);
  const carry = usePickUp<Shipment>((shipment, id) => {
    const i = items.find((v) => v.id === id);
    if (i) setAssign({ shipment, to: { id: i.vehicle!.id, label: nameOf(i) } });
  });
  const over = carry.held?.over ?? null;

  // ------------------------------------------------ full screen
  const enter = (forTv: boolean) => {
    setFull(true);
    setTv(forTv);
    setReplaying(false);
    // Some phones can't fill the screen; the page still fills the window.
    document.documentElement.requestFullscreen?.().catch(() => null);
  };
  const leave = useCallback(() => {
    setFull(false);
    setTv(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => null);
  }, []);
  useEffect(() => {
    if (!full) return;
    const changed = () => !document.fullscreenElement && leave();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && !document.fullscreenElement && !document.querySelector('[role="dialog"], [role="menu"]') && leave();
    document.addEventListener('fullscreenchange', changed);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('fullscreenchange', changed);
      document.removeEventListener('keydown', key);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => null);
    };
  }, [full, leave]);

  // ------------------------------------------------ the map
  const pickInReplay = useCallback((id: string) => setPicked((was) => (was === id ? null : id)), []);
  const replay = useReplay(replaying, picked, pickInReplay);
  const map = (at: { picked: string | null; focus: Place | null; fit: number }) => {
    const chosen = items.find((i) => i.id === at.picked);
    const going = chosen && outWith(chosen), goal = going?.destination;
    // Not before the vehicles are known: the map opens on the first pins it gets.
    const pins: Pin[] = (fleet.loading ? [] : (places ?? [])).map((l) => ({ id: l.id, lat: l.latitude, lng: l.longitude, label: l.name, node: <PlacePin type={l.type} inactive={l.status !== 'active'} />, z: 1 }));
    pins.push(...(fleet.loading ? [] : (zones ?? [])).map((z) => ({ id: z.id, lat: z.latitude, lng: z.longitude, label: z.danger ? `${z.name}, danger area` : z.name, node: <ZonePin danger={z.danger} />, z: 0, quiet: true })));
    let line: Place[] | null = null;
    // The road it really takes, when the traffic service knows it; else a straight line to where it is going.
    const mine = !replaying && chosen && at.picked === picked;
    const planned = mine && trip?.route ? ahead(trip.route, chosen.position) : null;
    // The road already driven, solid, up to the vehicle; the road left, dashed, from it.
    const driven = mine && trip?.driven?.length ? behind(trip.driven, chosen.position) : null;
    if (replaying) pins.push(...replay.pins);
    else {
      for (const i of items) {
        if (!i.position) continue;
        const free = i.state === 'free';
        const on = at.picked === i.id || over === i.id;
        pins.push({
          id: i.id, lat: i.position.latitude, lng: i.position.longitude, label: `${nameOf(i)}, ${STATES[i.state].label.toLowerCase()}`, z: on ? 5 : inTrouble(i) ? 4 : 3, onClick: () => pickItem(i.id), drop: free ? i.id : undefined,
          heading: moves(i) ? i.position.heading : null, seenAt: i.position.seenAt,
          node: moves(i) ? <MovingPin type={i.vehicle?.type ?? 'truck'} state={i.state} selected={on} pulse={s.motion && inTrouble(i)} fresh={freshness(i.position.seenAt, now)} /> : <VehiclePin type={i.vehicle?.type ?? 'truck'} state={i.state} selected={on} pulse={s.motion && inTrouble(i)} />,
        });
      }
      // Under the chosen vehicle, upright whichever way it turns: what is left of the trip, and how fresh the position is.
      if (chosen?.position && going && !tv) {
        const { kmLeft, minutesLeft } = going;
        const fresh = freshness(chosen.position.seenAt, now);
        pins.push({
          id: 'tag', lat: chosen.position.latitude, lng: chosen.position.longitude, seenAt: chosen.position.seenAt, z: 6,
          label: `${kmLeft != null ? `${kmLeft.toFixed(kmLeft < 10 ? 1 : 0)} km left, ` : ''}seen ${age(chosen.position.seenAt, now)} ago`,
          node: (
            <span className="pointer-events-none mt-24 flex items-center gap-1.5 whitespace-nowrap rounded-full border border-edge bg-surface px-2.5 py-1 text-xs font-medium text-fg shadow-md">
              {kmLeft != null && <span className="tabular-nums">{kmLeft.toFixed(kmLeft < 10 ? 1 : 0)} km</span>}
              {minutesLeft != null && <span className="tabular-nums text-muted">· {span(minutesLeft)}</span>}
              <span className={`tabular-nums ${fresh === 'live' ? 'text-muted' : fresh === 'late' ? 'text-warn' : 'text-muted line-through decoration-muted/50'}`}>{kmLeft != null || minutesLeft != null ? '· ' : ''}seen {age(chosen.position.seenAt, now)} ago</span>
            </span>
          ),
        });
      }
      if (goal?.latitude != null && goal.longitude != null) {
        const there = { lat: goal.latitude, lng: goal.longitude };
        pins.push({ id: 'goal', ...there, label: goal.name ?? 'Going here', node: <GoalPin />, z: 2 });
        if (chosen?.position) line = [{ lat: chosen.position.latitude, lng: chosen.position.longitude }, there];
      }
    }
    return <MapView pins={pins} areas={zones?.map((z) => ({ lat: z.latitude, lng: z.longitude, radiusM: z.radiusM, danger: z.danger }))} line={planned ?? line} trail={replaying ? replay.trail : driven} follow={following && !replaying && !tv ? at.picked : null} onLeave={() => setFollowing(false)} under={!chosen || replaying || tv ? 0 : following ? 90 : 290} focus={at.focus} fit={at.fit} still={replaying} covered={floating && wide && !tv ? covers(layout.places) : undefined} buttons={floating && wide ? 'bottom-left' : 'top-right'} />;
  };

  if (!layout.ready) return <Skeleton className="h-[70vh] w-full" />;

  const urgent = attention.data?.data ?? [];
  const sos = urgent.some((a) => a.kind === 'sos') ? <SosBar list={urgent} items={items} onPick={show} onHandle={onHandle} /> : null;
  const handle = handling && <HandleDialog key={handling.id} about={handling} onClose={() => setHandling(null)} onDone={() => { setHandling(null); setVersion((n) => n + 1); }} />;

  if (tv) return <div className="page-bg fixed inset-0 z-[35] p-2"><Tv items={items} figures={figures} map={map} sos={sos} onExit={leave} />{handle}</div>;

  const current = items.find((i) => i.id === picked);
  const mapWithCard = (
    <div className="relative h-full">
      {/* Entering and leaving the replay shows the whole area again. */}
      {map({ picked, focus, fit: replay.ready ? fit + 1000 : fit })}
      {current && !replaying && <div className="absolute inset-x-3 bottom-3 z-[26] mx-auto w-fit max-w-[calc(100%-1.5rem)]"><VehicleCard key={current.id} item={current} trip={trip} onWrite={current.shipment && onWrite ? () => onWrite({ shipmentId: current.shipment!.id }) : undefined} onStory={current.shipment && seesShipments ? () => setStory(current.id) : undefined} following={following} onFollow={current.position ? () => setFollowing(!following) : undefined} onClose={() => { setPicked(null); setFollowing(false); }} /></div>}
    </div>
  );
  const about: Record<PanelId, Omit<BoardPanel, 'id'>> = {
    map: { title: 'Map', icon: <MapIcon />, body: mapWithCard },
    attention: { title: 'Needs attention', icon: <CircleAlert />, body: <AttentionList got={attention} items={items} picked={picked} onPick={show} onWrite={onWrite} onHandle={onHandle} /> },
    vehicles: {
      title: s.moduleOn('fleet') ? 'Vehicles' : 'On the road', icon: <Truck />,
      body: <VehicleList items={items} loading={fleet.loading} error={fleet.error} picked={picked} onPick={pickItem} dropping={!!carry.held} over={over} />,
    },
    numbers: { title: 'Right now', icon: <Hash />, body: <Numbers figures={figures} /> },
    waiting: { title: s.moduleOn('fleet') ? 'Waiting for a vehicle' : 'Waiting to go', icon: <PackageOpen />, body: <Waiting version={version} pick={mayDrop ? carry.pick : () => () => {}} onAssign={mayAssign ? (shipment) => setAssign({ shipment }) : undefined} held={carry.held?.item.id} /> },
    next: { title: 'What happens next', icon: <Clock />, body: <Next version={version} onPick={(id) => items.some((i) => i.id === id) && show(id)} onWrite={onWrite} /> },
    alerts: { title: 'Notifications', icon: <Bell />, body: <Alerts /> },
    drivers: { title: 'Drivers', icon: <UserRound />, body: <Drivers /> },
  };
  const panels: BoardPanel[] = choices.map((id) => ({ id, ...about[id] }));
  const showing = (id: PanelId) => layout.places.some((p) => p.id === id);

  const save = async (work: () => Promise<void>, said: string) => {
    setAsking(null);
    try {
      await work();
      toast(said);
    } catch (e) {
      toast((e as Error).message, 'bad');
    }
  };

  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      <span className="flex items-center gap-2 text-sm text-muted">
        <span aria-hidden className={`h-2 w-2 rounded-full ${replaying ? 'bg-info' : fleet.error ? 'bg-bad' : 'bg-ok'}`} />
        {replaying ? 'Replay' : fleet.at ? `Live, updated ${new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium', timeZone: s.branding.timezone }).format(fleet.at)}` : 'Loading'}
      </span>
      {urgent.length > 0 && !replaying && !(wide && showing('attention')) && <Button size="sm" variant="secondary" icon={<span aria-hidden className="h-1.5 w-1.5 rounded-full bg-warn" />} onClick={() => (wide ? layout.set(add(layout.places, layout.kind, USUAL.attention)) : setTab('attention'))}>{urgent.length} {urgent.length === 1 ? 'needs' : 'need'} attention</Button>}
      <div className="ml-auto flex flex-wrap items-center gap-1">
        {onWrite && <Button size="sm" variant="ghost" icon={<MessageCircle className="h-4 w-4" />} onClick={() => onWrite({})}>Message</Button>}
        {wide && s.moduleOn('shipments') && <Button size="sm" variant="ghost" icon={<MapPinned className="h-4 w-4" />} onClick={() => setZoning(true)}>Zones</Button>}
        <Button size="sm" variant="ghost" onClick={() => setFit((n) => n + 1)}>Show all</Button>
        {wide && (
          <Menu trigger={() => <Button size="sm" variant="ghost" icon={<LayoutGrid className="h-4 w-4" />}>Panels</Button>}>
            <div className="w-64" onClick={(e) => e.stopPropagation()}>
              <div className="space-y-2.5 px-3 py-2">
                {choices.map((id) => <Checkbox key={id} label={about[id].title} checked={showing(id)} onChange={() => layout.set(showing(id) ? remove(layout.places, layout.kind, id) : add(layout.places, layout.kind, USUAL[id]))} />)}
              </div>
              <div className="my-1 h-px bg-line" />
              <MenuItem icon={<RotateCcw />} onClick={layout.reset}>Reset my layout</MenuItem>
              {s.can('appearance.manage') && <MenuItem icon={<Users />} onClick={() => setAsking('start')}>Make this everyone&apos;s start</MenuItem>}
              {s.can('appearance.manage') && layout.hasStart && <MenuItem icon={<RotateCcw />} onClick={() => setAsking('clear')}>Back to the Atlas start</MenuItem>}
            </div>
          </Menu>
        )}
        {s.moduleOn('fleet') && <Button size="sm" variant="ghost" aria-pressed={replaying} icon={<Rewind className="h-4 w-4" />} onClick={() => setReplaying(!replaying)}>Replay</Button>}
        {wide && <Button size="sm" variant="ghost" icon={<TvIcon className="h-4 w-4" />} onClick={() => enter(true)}>TV</Button>}
        <Button size="sm" variant="ghost" aria-label={full ? 'Leave full screen' : 'Full screen'} title={full ? 'Leave full screen' : 'Full screen'} icon={full ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />} onClick={() => (full ? leave() : enter(false))} />
      </div>
    </div>
  );

  const told = items.find((i) => i.id === story);
  const dialogs = (
    <>
      {handle}
      {writing && <MessageDialog key={writing.shipmentId ?? ''} start={writing} onClose={() => setWriting(null)} />}
      {told?.shipment && !writing && <StoryDrawer item={told} shipmentId={told.shipment.id} trip={told.id === picked ? trip : undefined} onClose={() => setStory(null)} onWrite={onWrite && (() => onWrite({ shipmentId: told.shipment!.id }))} />}
      {zoning && <ZonesDrawer zones={zones ?? []} onClose={() => setZoning(false)} onChanged={() => setVersion((n) => n + 1)} />}
      {assign && <AssignDialog key={assign.shipment.id + (assign.to?.id ?? '')} shipment={assign.shipment} to={assign.to} onClose={() => setAssign(null)} onDone={() => { setAssign(null); setVersion((n) => n + 1); }} />}
      <Confirm open={asking === 'start'} onClose={() => setAsking(null)} onConfirm={() => save(layout.makeStart, "Saved. This is everyone's start now.")} title="Make this everyone's start?" confirmLabel="Save for everyone">
        Everyone in the business starts from this layout. People who arranged their own keep theirs until they reset it.
      </Confirm>
      <Confirm open={asking === 'clear'} onClose={() => setAsking(null)} onConfirm={() => save(layout.clearStart, 'Back to the layout Atlas comes with.')} title="Go back to the Atlas layout?" confirmLabel="Go back">
        The start you saved for everyone is removed. People who arranged their own keep theirs.
      </Confirm>
      {carry.held && <Held x={carry.held.x} y={carry.held.y} ready={!!over}><PackageOpen className="h-4 w-4 text-muted" />{carry.held.item.number}</Held>}
    </>
  );

  return (
    <div className={`flex flex-col gap-3 ${full ? 'page-bg fixed inset-0 z-[35] p-3' : wide ? 'h-[calc(100dvh-var(--bar)-var(--chrome))] min-h-[560px]' : ''} ${full && !wide ? 'overflow-y-auto' : ''}`}>
      {!replaying && sos}
      {toolbar}
      {replaying && replay.bar(() => setReplaying(false))}
      {fleet.error && !fleet.data && <Notice>{fleet.error}</Notice>}
      {wide ? (
        <div className={`min-h-0 flex-1 ${floating ? 'overflow-hidden rounded-panel border border-line' : 'p-0'}`}>
          <Board kind={layout.kind} panels={panels} places={layout.places} onChange={layout.set} back={floating ? mapWithCard : undefined} />
        </div>
      ) : (
        <>
          <div className="h-[46dvh] shrink-0 overflow-hidden rounded-panel border border-line">{mapWithCard}</div>
          <Tabs value={tab} onChange={setTab} items={choices.filter((id) => id !== 'map').map((id) => ({ value: id, label: about[id].title }))} />
          <div className="panel overflow-hidden pt-3">{(about[tab] && allowed.includes(tab) ? about[tab] : about.vehicles).body}</div>
        </>
      )}
      {dialogs}
    </div>
  );
}
