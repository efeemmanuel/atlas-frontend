/**
 * Command center: every rider on a map that fills the screen, with one slim panel over it (who needs attention, the vehicles, what waits).
 * Whoever wants more at once arranges panels themselves (Board; how it starts: src/components/command/layout.ts), kept per device.
 * Vehicles that need attention come first. A waiting delivery dropped on a free vehicle opens the assign form.
 */
'use client';
import { Bell, CircleAlert, Clock, Ellipsis, Hash, LayoutGrid, Map as MapIcon, MapPinned, Maximize, MessageCircle, Minimize, PackageOpen, PanelLeftClose, PanelLeftOpen, RotateCcw, Rewind, Scan, Truck, Tv as TvIcon, UserRound, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AssignDialog } from '@/components/shipments/shipment-actions';
import { Shipment } from '@/components/shipments/types';
import { age, ahead, behind, FleetItem, freshness, inTrouble, moves, span, Trip, nameOf, troubleFirst, useLive, useNow, withQuery } from '@/components/command/data';
import { PanelId, useLayout } from '@/components/command/layout';
import { Alerts, Drivers, Numbers, useFigures, Waiting } from '@/components/command/panels';
import { Held, usePickUp } from '@/components/command/pick-up';
import { useReplay } from '@/components/command/replay';
import { MessageDialog } from '@/components/command/message-dialog';
import { Attention, AttentionList, HandleDialog, Next, SosBar, useAttention, Writing } from '@/components/command/road';
import { StoryDrawer } from '@/components/command/story';
import { Zone, ZonePin, ZonesDrawer } from '@/components/command/zones';
import { Tv } from '@/components/command/tv';
import { VehicleCard, VehicleList } from '@/components/command/vehicles';
import { GoalPin, MovingPin, PlacePin, STATES, VehiclePin } from '@/components/map/icons';
import { MapView } from '@/components/map/lazy';
import type { Pin, Place } from '@/components/map/map-view';
import { Board, BoardPanel, Button, Checkbox, Confirm, Menu, MenuItem, Notice, Skeleton, Tabs, useToast } from '@/components/ui';
import { add, remove } from '@/lib/board';
import { useWide } from '@/lib/look';
import { useSetPageTitle } from '@/lib/page-title';
import { useSession } from '@/lib/session';

const NO_ITEMS: FleetItem[] = [];

export default function CommandCenterPage() {
  return (
    <>
      <Title />
      <CommandCenter />
    </>
  );
}

/** The panel on the map shows the title. */
function Title() {
  useSetPageTitle({ title: 'Command center', own: true });
  return null;
}

const SLIM = 404; // the slim panel and the room round it
const TABS: { id: PanelId; label: string }[] = [{ id: 'attention', label: 'Attention' }, { id: 'vehicles', label: 'Vehicles' }, { id: 'waiting', label: 'Waiting' }, { id: 'next', label: 'Next' }];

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
  const [board, setBoard] = useState(() => typeof window !== 'undefined' && localStorage.getItem('atlas.map') === 'board');
  const [open, setOpen] = useState(true);
  const arrange = (on: boolean) => { localStorage.setItem('atlas.map', on ? 'board' : 'map'); setBoard(on); };

  // ------------------------------------------------ what this person may see
  const seesShipments = s.can('shipments.view');
  const mayAssign = seesShipments && s.can('shipments.dispatch');
  const onWrite = seesShipments && s.can('shipments.dispatch') ? setWriting : undefined;
  const onHandle = seesShipments && s.can('shipments.dispatch') ? setHandling : undefined;
  const mayDrop = mayAssign && s.can('fleet.view');
  const allowed: PanelId[] = ['map', 'attention', 'vehicles', 'numbers', ...(seesShipments ? (['waiting', 'next'] as const) : []), ...(s.can('shipments.view') ? (['alerts'] as const) : []), ...(s.can('fleet.view') ? (['drivers'] as const) : [])];
  const layout = useLayout(allowed);
  const choices = allowed;

  const fleet = useLive<{ items: FleetItem[] }>(withQuery('/fleet-map', { branchId: s.branchId }), following ? 5 : 10, version);
  const attention = useAttention(true, version);
  const zones = useLive<{ data: Zone[] }>('/map-zones', 300, version).data?.data;
  const figures = useFigures(fleet.data?.items, version, attention.data?.data.length);
  const items = useMemo(() => (fleet.data ? troubleFirst(fleet.data.items) : NO_ITEMS), [fleet.data]);
  const picking = items.find((i) => i.id === picked);
  const trip = useLive<Trip>(seesShipments && picking?.shipment ? `/fleet-map/trips/${picking.shipment.id}` : null, 60, version).data;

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
    const goal = chosen?.shipment?.destination;
    // Not before the vehicles are known: the map opens on the first pins it gets.
    const pins: Pin[] = fleet.loading ? [] : s.branches.flatMap((b) => (b.latitude == null || b.longitude == null || b.status !== 'active' ? [] : [{ id: b.id, lat: b.latitude, lng: b.longitude, label: b.name, node: <PlacePin />, z: 1 }]));
    pins.push(...(fleet.loading ? [] : (zones ?? [])).map((z) => ({ id: z.id, lat: z.latitude, lng: z.longitude, label: z.danger ? `${z.name}, danger area` : z.name, node: <ZonePin danger={z.danger} />, z: 0, quiet: true })));
    let line: Place[] | null = null;
    // The road it really takes, when the traffic service knows it; else a straight line to where it is going.
    const mine = !replaying && chosen && at.picked === picked;
    const road = mine && trip?.route ? ahead(trip.route, chosen.position) : null;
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
          node: moves(i) ? <MovingPin type={i.vehicle?.type ?? 'motorcycle'} state={i.state} selected={on} pulse={s.motion && inTrouble(i)} fresh={freshness(i.position.seenAt, now)} /> : <VehiclePin type={i.vehicle?.type ?? 'motorcycle'} state={i.state} selected={on} pulse={s.motion && inTrouble(i)} />,
        });
      }
      // Under the chosen vehicle, upright whichever way it turns: what is left of the trip, and how fresh the position is.
      if (chosen?.position && chosen.shipment && !tv) {
        const { kmLeft, minutesLeft } = chosen.shipment;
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
    return <MapView pins={pins} areas={zones?.map((z) => ({ lat: z.latitude, lng: z.longitude, radiusM: z.radiusM, danger: z.danger }))} line={road ?? line} trail={replaying ? replay.trail : driven} follow={following && !replaying && !tv ? at.picked : null} onLeave={() => setFollowing(false)} under={!chosen || replaying || tv ? 0 : following ? 90 : 290} focus={at.focus} fit={at.fit} still={replaying} buttons="bottom-right" covered={wide && !board && open && !tv ? { left: SLIM / Math.max(SLIM * 2, window.innerWidth - (full ? 0 : 240)), right: 0, top: 0, bottom: 0 } : undefined} />;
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
      {current && !replaying && <div className="pointer-events-none absolute inset-x-3 bottom-3 z-[26] flex justify-center [&>*]:pointer-events-auto" style={wide && !board && open ? { left: SLIM } : undefined}><VehicleCard key={current.id} item={current} trip={trip} onWrite={current.shipment && onWrite ? () => onWrite({ shipmentId: current.shipment!.id }) : undefined} onStory={current.shipment && seesShipments ? () => setStory(current.id) : undefined} following={following} onFollow={current.position ? () => setFollowing(!following) : undefined} onClose={() => { setPicked(null); setFollowing(false); }} /></div>}
    </div>
  );
  const about: Record<PanelId, Omit<BoardPanel, 'id'>> = {
    map: { title: 'Map', icon: <MapIcon />, body: mapWithCard },
    attention: { title: 'Needs attention', icon: <CircleAlert />, body: <AttentionList got={attention} items={items} picked={picked} onPick={show} onWrite={onWrite} onHandle={onHandle} /> },
    vehicles: {
      title: 'Vehicles', icon: <Truck />,
      body: <VehicleList items={items} loading={fleet.loading} error={fleet.error} picked={picked} onPick={pickItem} dropping={!!carry.held} over={over} />,
    },
    numbers: { title: 'Right now', icon: <Hash />, body: <Numbers figures={figures} /> },
    waiting: { title: 'Waiting for a rider', icon: <PackageOpen />, body: <Waiting version={version} pick={mayDrop ? carry.pick : () => () => {}} onAssign={mayAssign ? (shipment) => setAssign({ shipment }) : undefined} held={carry.held?.item.id} /> },
    next: { title: 'What happens next', icon: <Clock />, body: <Next version={version} onPick={(id) => items.some((i) => i.id === id) && show(id)} onWrite={onWrite} /> },
    alerts: { title: 'Notifications', icon: <Bell />, body: <Alerts /> },
    drivers: { title: 'Riders', icon: <UserRound />, body: <Drivers /> },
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

  const live = (
    <span className="flex items-center gap-1.5 text-xs text-muted" title={fleet.at ? `Updated ${new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium', timeZone: s.branding.timezone }).format(fleet.at)}` : undefined}>
      <span aria-hidden className={`h-2 w-2 rounded-full ${replaying ? 'bg-info' : fleet.error ? 'bg-bad' : 'bg-ok'}`} />
      {replaying ? 'Replay' : fleet.error ? 'No connection' : fleet.at ? 'Live' : 'Loading'}
    </span>
  );
  const tools = (
    <>
      {onWrite && <Button size="sm" variant="ghost" icon={<MessageCircle className="h-4 w-4" />} onClick={() => onWrite({})}>Message</Button>}
      <Button size="sm" variant="ghost" aria-pressed={replaying} icon={<Rewind className="h-4 w-4" />} onClick={() => setReplaying(!replaying)}>Replay</Button>
      <Button size="sm" variant="ghost" aria-label={full ? 'Leave full screen' : 'Full screen'} icon={full ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />} onClick={() => (full ? leave() : enter(false))} />
      <Menu trigger={() => <Button size="sm" variant="ghost" aria-label="More" icon={<Ellipsis className="h-4 w-4" />} />}>
        <MenuItem icon={<Scan />} onClick={() => setFit((n) => n + 1)}>Show everything</MenuItem>
        {wide && <MenuItem icon={<MapPinned />} onClick={() => setZoning(true)}>Zones</MenuItem>}
        {wide && <MenuItem icon={<TvIcon />} onClick={() => enter(true)}>Show on a TV</MenuItem>}
        {wide && <div className="my-1 h-px bg-line" />}
        {wide && !board && <MenuItem icon={<LayoutGrid />} onClick={() => arrange(true)}>Arrange my own panels</MenuItem>}
        {wide && board && <MenuItem icon={<MapIcon />} onClick={() => arrange(false)}>Back to the big map</MenuItem>}
      </Menu>
    </>
  );
  /** Only while somebody arranges panels: which ones, and how everybody starts. */
  const panelMenu = (
    <Menu trigger={() => <Button size="sm" variant="ghost" icon={<LayoutGrid className="h-4 w-4" />}>Panels</Button>}>
      <div className="w-64" onClick={(e) => e.stopPropagation()}>
        <div className="space-y-2.5 px-3 py-2">
          {choices.map((id) => <Checkbox key={id} label={about[id].title} checked={showing(id)} onChange={() => layout.set(showing(id) ? remove(layout.places, id) : add(layout.places, id))} />)}
        </div>
        <div className="my-1 h-px bg-line" />
        <MenuItem icon={<RotateCcw />} onClick={layout.reset}>Reset my layout</MenuItem>
        {s.can('settings.manage') && <MenuItem icon={<Users />} onClick={() => setAsking('start')}>Make this everyone&apos;s start</MenuItem>}
        {s.can('settings.manage') && layout.hasStart && <MenuItem icon={<RotateCcw />} onClick={() => setAsking('clear')}>Back to the Atlas start</MenuItem>}
      </div>
    </Menu>
  );

  // ------------------------------------------------ the slim panel
  const tabs = TABS.filter((t) => allowed.includes(t.id));
  const at = tabs.some((t) => t.id === tab) ? tab : 'vehicles';
  const inTabs = ['Need attention', 'Waiting']; // the tabs count these already
  const slim = (
    <>
      <div className="flex items-center gap-3 px-4 pb-3 pt-4">
        <h1 className="flex-1 truncate text-lg font-semibold tracking-tight text-fg">Command center</h1>
        {live}
        {wide && <button type="button" onClick={() => setOpen(false)} aria-label="Hide the panel" className="-mr-1.5 rounded-ctl p-1.5 text-muted outline-none hover:bg-surface-2 hover:text-fg focus-visible:ring-2 focus-visible:ring-brand"><PanelLeftClose className="h-4 w-4" /></button>}
      </div>
      <dl className="flex justify-between gap-3 px-4 pb-4">
        {figures.filter((f) => !inTabs.includes(f.label)).map((f) => (
          <div key={f.label} className="flex flex-col-reverse">
            <dt className="text-xs text-muted">{f.label}</dt>
            <dd className={`text-xl font-semibold leading-tight tabular-nums ${f.tone === 'bad' ? 'text-bad' : 'text-fg'}`}>{f.value ?? '—'}</dd>
          </div>
        ))}
      </dl>
      <div className="px-4 [&>.tabs]:gap-5 [&>.tabs]:border-b-0"><Tabs value={at} onChange={setTab} items={tabs.map((t) => ({ value: t.id, label: t.label, count: t.id === 'attention' ? urgent.length || undefined : t.id === 'waiting' ? figures.find((f) => f.label === 'Waiting')?.value || undefined : undefined }))} /></div>
      <div className={`min-h-0 overflow-y-auto border-t border-line ${at === 'vehicles' ? 'pt-3' : '[&>ul]:border-t-0'}`}>{about[at].body}</div>
    </>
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

  const replayBar = replaying && replay.bar(() => setReplaying(false));
  const broken = fleet.error && !fleet.data && <Notice>{fleet.error}</Notice>;

  if (wide && board)
    return (
      <div className={`flex flex-col gap-3 ${full ? 'page-bg fixed inset-0 z-[35] p-3' : 'h-[calc(100dvh-var(--bar)-var(--chrome))] min-h-[560px]'}`}>
        {!replaying && sos}
        <div className="flex flex-wrap items-center gap-3"><h1 className="text-lg font-semibold tracking-tight text-fg">Command center</h1>{live}<div className="ml-auto flex items-center gap-1">{panelMenu}{tools}</div></div>
        {replayBar}
        {broken}
        <div className="min-h-0 flex-1"><Board panels={panels} places={layout.places} onChange={layout.set} /></div>
        {dialogs}
      </div>
    );

  if (!wide)
    return (
      <div className={full ? 'page-bg fixed inset-0 z-[35] overflow-y-auto' : 'bleed'}>
        <div className="relative h-[54dvh]">
          {mapWithCard}
          <div className="panel solid absolute right-3 top-3 z-20 flex items-center p-1">{tools}</div>
        </div>
        <div className="relative z-[27] -mt-4 rounded-t-panel bg-surface shadow-[var(--shadow-float)]">
          {(replayBar || sos || broken) && <div className="space-y-2 p-3 pb-0">{!replaying && sos}{replayBar}{broken}</div>}
          {slim}
        </div>
        {dialogs}
      </div>
    );

  return (
    <div className={full ? 'page-bg fixed inset-0 z-[35]' : 'bleed relative'}>
      {mapWithCard}
      {open
        ? <section aria-label="Command center" className="panel solid absolute left-4 top-4 z-20 flex max-h-[calc(100%-2rem)] w-[372px] flex-col overflow-hidden">{slim}</section>
        : <div className="panel solid absolute left-4 top-4 z-20 flex items-center p-1"><Button size="sm" variant="ghost" icon={<PanelLeftOpen className="h-4 w-4" />} onClick={() => setOpen(true)}>Show the panel{urgent.length ? ` (${urgent.length})` : ''}</Button></div>}
      <div className="panel solid absolute right-4 top-4 z-30 flex items-center gap-0.5 p-1">{tools}</div>
      {((!replaying && sos) || replayBar || broken) && <div className="absolute right-4 top-[4.25rem] z-20 space-y-2" style={{ left: open ? SLIM : 16 }}>{!replaying && sos}{replayBar}{broken}</div>}
      {dialogs}
    </div>
  );
}
