/**
 * The one map every screen uses (MapLibre). Import it from ./lazy.
 *
 * Map pictures come from OpenFreeMap unless NEXT_PUBLIC_MAP_STYLE / NEXT_PUBLIC_MAP_STYLE_DARK name another
 * provider's style, so the provider can change without touching a screen. If they can't load, the pins still
 * show on a plain background.
 */
'use client';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AttributionControl, GeoJSONSource, ExpressionSpecification, LineLayerSpecification, LngLatBounds, Map, Marker, NavigationControl, setWorkerUrl, StyleSpecification } from 'maplibre-gl';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Notice } from '@/components/ui';
import { useSession } from '@/lib/session';
import { Drive, Mover, Step, upTo } from './drive';

setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString());

const LIGHT = process.env.NEXT_PUBLIC_MAP_STYLE || 'https://tiles.openfreemap.org/styles/positron';
const DARK = process.env.NEXT_PUBLIC_MAP_STYLE_DARK || 'https://tiles.openfreemap.org/styles/dark';

/** Where a map without pins opens: the business's country. */
const COUNTRY: Record<string, [lng: number, lat: number, zoom: number]> = {
  NG: [8.1, 9.1, 5], GH: [-1.2, 7.9, 5.5], KE: [37.9, 0.2, 5], ZA: [24.7, -29, 4], GB: [-2.5, 54, 4.5], US: [-98, 39, 3],
};

export interface Place { lat: number; lng: number }
export interface Pin extends Place {
  id: string;
  /** Read out by screen readers and shown when pointed at. */
  label: string;
  node: ReactNode;
  /** Which way it is heading, in degrees from north: the map turns the picture. Left out = always upright. */
  heading?: number | null;
  /** When it was seen here: the pin drives here instead of jumping. */
  seenAt?: string;
  /** The last stretch it drove, from the API: it follows the road. */
  recent?: Step[] | null;
  /** Goes along with that pin. */
  with?: string;
  /** Higher ones sit on top. */
  z?: number;
  onClick?: () => void;
  /** Doesn't count when the map shows every pin. */
  quiet?: boolean;
  /** Things can be dropped on this pin: the page finds it by this name (data-drop). */
  drop?: string;
}

const isDark = () => document.documentElement.classList.contains('dark');
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const blank = (): StyleSpecification => ({ version: 8, sources: {}, layers: [{ id: 'blank', type: 'background', paint: { 'background-color': token('--bg') } }] });

export interface Sides { left: number; right: number; top: number; bottom: number }
const NOTHING: Sides = { left: 0, right: 0, top: 0, bottom: 0 };

/** A round area on the map, e.g. a zone. */
export interface Area extends Place { radiusM: number; danger?: boolean }

interface Props {
  pins: Pin[];
  areas?: Area[];
  /** Points joined by a dashed line, e.g. a truck and where it is going. */
  line?: Place[] | null;
  /** Points joined by a solid line in the brand colour: the way already driven. In pieces where nobody knows what was in between. */
  trail?: Place[] | Place[][] | null;
  /** The whole way of a day, quiet, under the part already driven. The map opens on all of it. */
  way?: Place[][] | null;
  /** Moves the map here when it changes. */
  focus?: Place | null;
  /** Shows every pin again when this number changes. */
  fit?: number;
  /** Called with the place that was clicked. */
  onPick?: (at: Place) => void;
  /** Inside a form: scrolling the page doesn't zoom or drag the map. */
  gentle?: boolean;
  /** Pins jump to a new place instead of gliding there (the replay moves them many times a second). */
  still?: boolean;
  /** Where the zoom buttons go. */
  buttons?: 'top-right' | 'bottom-left' | 'bottom-right';
  /** How much of each side lies under something else (0 to 1), so pins are shown in the part people can see. */
  covered?: Sides;
  /** How much of the bottom a card hides, in pixels: what it is about stays above it. */
  under?: number;
  /** The pin the map drives along with, close to the street and with buildings standing up. */
  follow?: string | null;
  /** The person moved the map themselves, so it stops following. */
  onLeave?: () => void;
}

export function MapView(props: Props) {
  const { branding, motion } = useSession();
  return <MapCanvas {...props} country={branding.country} motion={motion} />;
}

export function MapCanvas({ pins, areas, line, trail, way, focus, fit = 0, onPick, gentle, still, buttons = 'top-right', covered = NOTHING, under = 0, follow, onLeave, country, motion }: Props & { country: string; motion: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<Map>();
  const [drive, setDrive] = useState<Drive>();
  /** Goes up each time a style is ready: a new one (light / dark) starts without our lines. */
  const [styled, setStyled] = useState(0);
  const [problem, setProblem] = useState<'' | 'pictures' | 'browser'>('');
  const pick = useRef(onPick);
  const open = useRef(covered);
  const low = useRef(under);
  const leave = useRef(onLeave);
  useEffect(() => {
    pick.current = onPick;
    open.current = covered;
    low.current = under;
    leave.current = onLeave;
  });

  useEffect(() => {
    const [lng, lat, zoom] = COUNTRY[country] ?? [10, 10, 1.5];
    let m: Map;
    try {
      m = new Map({ container: box.current!, style: isDark() ? DARK : LIGHT, center: [lng, lat], zoom, attributionControl: false, cooperativeGestures: !!gentle, dragRotate: false });
    } catch {
      queueMicrotask(() => setProblem('browser')); // no WebGL
      return;
    }
    m.touchZoomRotate.disableRotation();
    m.addControl(new AttributionControl({ compact: true }), 'bottom-right');
    // On a small map the credits start folded behind their (i) button, so they don't cover it.
    if (box.current!.clientWidth < 640) m.once('load', () => box.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'));
    m.addControl(new NavigationControl({ showCompass: false }), buttons);
    m.on('click', (e) => pick.current?.({ lat: e.lngLat.lat, lng: e.lngLat.lng }));

    m.on('dragstart', () => leave.current?.());

    // Until the pictures' own style has loaded, an error means they can't be shown.
    let loaded = false;
    m.on('style.load', () => {
      loaded = true;
      standUp(m);
      if (!process.env.NEXT_PUBLIC_MAP_STYLE) tint(m);
      setStyled((n) => n + 1);
    });
    m.on('error', () => {
      if (loaded) return;
      loaded = true;
      setProblem('pictures');
      m.setStyle(blank());
    });
    let dark = isDark();
    const theme = new MutationObserver(() => {
      if (isDark() === dark) return;
      dark = isDark();
      loaded = false;
      setProblem('');
      m.setStyle(dark ? DARK : LIGHT);
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    const wheels = new Drive(m);
    queueMicrotask(() => { setDrive(wheels); setMap(m); });
    return () => {
      wheels.stop();
      theme.disconnect();
      m.remove();
      setMap(undefined);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Show every pin the first time there are some, and whenever `fit` changes.
  const fitted = useRef<{ map: Map; fit: number }>(undefined);
  useEffect(() => {
    const counted = pins.filter((p) => !p.quiet);
    if (!map || !counted.length || (fitted.current?.map === map && fitted.current.fit === fit)) return;
    const first = fitted.current?.map !== map;
    fitted.current = { map, fit };
    const all = [...counted, ...(way ?? []).flat()].reduce((b, p) => b.extend([p.lng, p.lat]), new LngLatBounds());
    const { clientWidth: w, clientHeight: h } = map.getContainer();
    const c = open.current;
    const padding = { left: 60 + c.left * w, right: 60 + c.right * w, top: 60 + c.top * h, bottom: 60 + c.bottom * h };
    map.fitBounds(all, { padding, maxZoom: 13, pitch: 0, animate: motion && !first });
  }, [map, pins, way, fit, motion]);

  useEffect(() => {
    if (!map || !focus) return;
    const { clientWidth: w, clientHeight: h } = map.getContainer();
    const c = open.current;
    map.easeTo({ center: [focus.lng, focus.lat], offset: [((c.left - c.right) * w) / 2, ((c.top - c.bottom) * h - low.current) / 2], zoom: Math.max(map.getZoom(), 11), animate: motion });
  }, [map, focus?.lat, focus?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // Back to the flat map from above once it stops following.
  const followed = useRef(false);
  useEffect(() => {
    if (!map) return;
    if (followed.current && !follow) map.easeTo({ pitch: 0, bearing: 0, zoom: 14, padding: { top: 0, bottom: 0, left: 0, right: 0 }, animate: motion });
    followed.current = !!follow;
  }, [map, follow, motion]);

  useAreas(map, styled, areas);
  useLine(map, styled, 'trip', line, { 'line-color': 'var(--fg)', 'line-width': 2.5, 'line-opacity': 0.7, 'line-dasharray': [1, 2] });
  useLine(map, styled, 'way', way, { 'line-color': 'var(--muted)', 'line-width': 3, 'line-opacity': 0.45 });
  useLine(map, styled, 'trail', trail, { 'line-color': 'var(--brand)', 'line-width': 4, 'line-opacity': 0.8 });

  // A line up to a bike that is still on its way there: drawn again while it drives.
  useEffect(() => {
    if (!map || !drive || !styled) return;
    const lines = [['trip', line], ['trail', trail]] as const;
    drive.tell(() => {
      for (const [id, places] of lines) {
        const last = inPieces(places).at(-1);
        if (!last?.length) continue;
        const pin = pins.find((p) => (p.recent || p.seenAt) && !p.with && [last[0], last.at(-1)!].some((e) => e.lat === p.lat && e.lng === p.lng)), m = pin && drive.movers.get(pin.id);
        if (m) map.getSource<GeoJSONSource>(id)?.setData(shapeOf([...inPieces(places).slice(0, -1), upTo(last, pin, m.at, m.rest())]));
      }
    });
    return () => drive.tell();
  }, [map, drive, styled, pins, line, trail]);

  return (
    <div className="relative isolate h-full w-full overflow-hidden rounded-[inherit]">
      <div ref={box} className={`h-full w-full ${onPick ? '[&_canvas]:!cursor-crosshair' : ''}`} />
      {map && drive && pins.map((p) => <MapPin key={p.id} map={map} drive={drive} pin={p} motion={motion && !still} followed={follow === p.id} under={under} />)}
      {problem && (
        <div className="page-bg absolute m-3 max-w-md rounded-ctl" style={{ left: `${covered.left * 100}%`, top: `${covered.top * 100}%` }}>
          <Notice tone="warn">{problem === 'browser' ? "This browser can't show maps. Try another one." : "The map pictures can't load right now. The pins are still in the right places."}</Notice>
        </div>
      )}
    </div>
  );
}

/** These pictures are grey all over: water gets a soft blue and parks a soft green, so a place is known at a glance. */
function tint(m: Map) {
  const [water, park] = isDark() ? ['#1b2938', '#16211b'] : ['#c9dff5', '#dcebdc'];
  for (const l of m.getStyle().layers) {
    if (l.type !== 'fill') continue;
    if (l['source-layer'] === 'water') m.setPaintProperty(l.id, 'fill-color', water);
    if (l['source-layer'] === 'park' || /wood|grass|park/.test(l.id)) m.setPaintProperty(l.id, 'fill-color', park);
  }
}

/** Buildings with their height, close up. Some styles bring their own. */
function standUp(m: Map) {
  if (!m.getSource('openmaptiles') || m.getStyle().layers.some((l) => l.type === 'fill-extrusion')) return;
  const height = ['interpolate', ['linear'], ['zoom'], 14, 0, 15.5, ['coalesce', ['get', 'render_height'], 6]] as ExpressionSpecification;
  m.addLayer({ id: 'atlas-buildings', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 14, paint: { 'fill-extrusion-color': token('--muted'), 'fill-extrusion-height': height, 'fill-extrusion-opacity': 0.35 } });
}

/** The outline of a round area: 48 points around its middle. */
function ring({ lat, lng, radiusM }: Area): [number, number][] {
  const [up, side] = [radiusM / 111_195, radiusM / (111_195 * Math.cos((lat * Math.PI) / 180))];
  return Array.from({ length: 49 }, (_, i) => [lng + side * Math.cos((i * Math.PI) / 24), lat + up * Math.sin((i * Math.PI) / 24)]);
}

function useAreas(map: Map | undefined, styled: number, areas: Area[] | undefined) {
  const shape = JSON.stringify((areas ?? []).map((a) => ({ type: 'Feature', properties: { danger: !!a.danger }, geometry: { type: 'Polygon', coordinates: [ring(a)] } })));
  useEffect(() => {
    if (!map || !styled) return;
    const data = { type: 'FeatureCollection' as const, features: JSON.parse(shape) };
    try {
      const source = map.getSource<GeoJSONSource>('areas');
      if (source) return void source.setData(data);
      map.addSource('areas', { type: 'geojson', data });
      const colour = ['case', ['get', 'danger'], token('--bad'), token('--brand')] as ExpressionSpecification;
      map.addLayer({ id: 'areas', type: 'fill', source: 'areas', paint: { 'fill-color': colour, 'fill-opacity': 0.12 } });
      map.addLayer({ id: 'areas-edge', type: 'line', source: 'areas', paint: { 'line-color': colour, 'line-width': 1.5, 'line-opacity': 0.8 } });
    } catch {
      // As with the lines: the coming 'style.load' draws it.
    }
  }, [map, styled, shape]);
}

const inPieces = (places: Place[] | Place[][] | null | undefined) => (Array.isArray(places?.[0]) ? places : [places ?? []]) as Place[][];
const shapeOf = (pieces: Place[][]) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'MultiLineString' as const, coordinates: pieces.filter((x) => x.length > 1).map((x) => x.map((p) => [p.lng, p.lat] as [number, number])) } });

/** A line on the map, redrawn after every new style. Colours written as var(--name) are read from the theme. */
function useLine(map: Map | undefined, styled: number, id: string, places: Place[] | Place[][] | null | undefined, paint: LineLayerSpecification['paint'] & { 'line-color': string }) {
  const points = JSON.stringify(shapeOf(inPieces(places)));
  const { 'line-color': colour, ...rest } = paint;
  const look = JSON.stringify(rest);
  useEffect(() => {
    // Mid style swap (theme change, or falling back after the pictures failed) a line can't be added yet;
    // the next 'style.load' bumps `styled` and this runs again.
    if (!map || !styled) return;
    const data = JSON.parse(points) as ReturnType<typeof shapeOf>;
    try {
      const source = map.getSource<GeoJSONSource>(id);
      if (source) return void source.setData(data);
      map.addSource(id, { type: 'geojson', data });
      map.addLayer({ id, type: 'line', source: id, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { ...JSON.parse(look), 'line-color': token(String(colour).slice(4, -1)) } });
    } catch {
      // "Style is not done loading": skipped; the coming 'style.load' redraws it.
    }
  }, [map, styled, id, points, colour, look]);
}

const QUICK = 1500;
const stepsOf = (p: Pin): Step[] => (p.recent?.length ? p.recent.map((x) => [...x] as Step) : [[Date.parse(p.seenAt!) / 1000, p.lat, p.lng]]);

/** One pin. Somebody who was seen drives there (drive.ts), unless animations are off; anything else stands where it is. */
function MapPin({ map, drive, pin, motion, followed, under }: { map: Map; drive: Drive; pin: Pin; motion: boolean; followed: boolean; under: number }) {
  const [el] = useState(() => document.createElement('div'));
  const marker = useRef<Marker>(undefined);
  const { id, lat, lng, z = 0, heading = null, seenAt, recent, with: goesWith } = pin;

  useEffect(() => {
    // Between two pixels too: slow driving stays smooth.
    const m = new Marker({ element: el, anchor: 'center', subpixelPositioning: true }).setLngLat([lng, lat]).addTo(map);
    marker.current = m;
    return () => {
      marker.current = undefined;
      drive.movers.delete(id);
      drive.riders.delete(id);
      m.remove();
    };
  }, [map, drive, el, id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = marker.current;
    if (!m) return;
    const flat = heading === null ? 'viewport' : 'map';
    m.setRotationAlignment(flat).setPitchAlignment(flat);
    if (goesWith) {
      m.setLngLat([lng, lat]);
      drive.riders.set(id, { with: goesWith, marker: m });
      drive.along();
      return;
    }
    if (!seenAt) {
      m.setLngLat([lng, lat]).setRotation(heading ?? 0);
      return;
    }
    const mover = drive.movers.get(id);
    if (mover) mover.hear(stepsOf(pin), heading);
    else drive.movers.set(id, new Mover(id, m, stepsOf(pin), heading));
    if (motion) drive.start();
    else { drive.movers.get(id)!.arrive(); drive.along(); drive.told(); }
  }, [map, drive, id, lat, lng, heading, seenAt, recent, goesWith, motion]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!followed) return;
    const m = drive.movers.get(id), at = m?.at ?? { lng, lat }, facing = m?.turned ?? heading;
    // The map flies to it first, then drives along.
    drive.follow(id, motion ? performance.now() + QUICK : 0);
    map.easeTo({ center: at, zoom: 17, pitch: 60, padding: { top: 0, bottom: under, left: 0, right: 0 }, ...(facing !== null && { bearing: facing }), duration: QUICK, animate: motion });
    if (motion) drive.start();
    return () => drive.letGo(id);
  }, [map, drive, followed]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    el.style.setProperty('z-index', String(z));
  }, [el, z]);

  return createPortal(
    pin.onClick ? (
      <button type="button" title={pin.label} aria-label={pin.label} data-drop={pin.drop} className="block cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand" onClick={(e) => { e.stopPropagation(); pin.onClick!(); }}>{pin.node}</button>
    ) : (
      <span title={pin.label} role="img" aria-label={pin.label}>{pin.node}</span>
    ),
    el,
  );
}
