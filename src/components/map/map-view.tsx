/**
 * The one map every screen uses (MapLibre). Import it from ./lazy.
 *
 * Map pictures come from OpenFreeMap unless NEXT_PUBLIC_MAP_STYLE / NEXT_PUBLIC_MAP_STYLE_DARK name another
 * provider's style, so the provider can change without touching a screen. If they can't load, the pins still
 * show on a plain background.
 */
'use client';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AttributionControl, GeoJSONSource, LineLayerSpecification, LngLatBounds, Map, Marker, NavigationControl, setWorkerUrl, StyleSpecification } from 'maplibre-gl';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Notice } from '@/components/ui';
import { useSession } from '@/lib/session';

setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString());

const LIGHT = process.env.NEXT_PUBLIC_MAP_STYLE || 'https://tiles.openfreemap.org/styles/liberty';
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
  /** Higher ones sit on top. */
  z?: number;
  onClick?: () => void;
  /** Things can be dropped on this pin: the page finds it by this name (data-drop). */
  drop?: string;
}

const isDark = () => document.documentElement.classList.contains('dark');
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const blank = (): StyleSpecification => ({ version: 8, sources: {}, layers: [{ id: 'blank', type: 'background', paint: { 'background-color': token('--bg') } }] });

export interface Sides { left: number; right: number; top: number; bottom: number }
const NOTHING: Sides = { left: 0, right: 0, top: 0, bottom: 0 };

export function MapView({ pins, line, trail, focus, fit = 0, onPick, gentle, still, buttons = 'top-right', covered = NOTHING }: {
  pins: Pin[];
  /** Points joined by a dashed line, e.g. a truck and where it is going. */
  line?: Place[] | null;
  /** Points joined by a solid line in the brand colour: the way already driven. */
  trail?: Place[] | null;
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
  buttons?: 'top-right' | 'bottom-left';
  /** How much of each side lies under something else (0 to 1), so pins are shown in the part people can see. */
  covered?: Sides;
}) {
  const { branding, motion } = useSession();
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<Map>();
  /** Goes up each time a style is ready: a new one (light / dark) starts without our lines. */
  const [styled, setStyled] = useState(0);
  const [problem, setProblem] = useState<'' | 'pictures' | 'browser'>('');
  const pick = useRef(onPick);
  const open = useRef(covered);
  useEffect(() => {
    pick.current = onPick;
    open.current = covered;
  });

  useEffect(() => {
    const [lng, lat, zoom] = COUNTRY[branding.country] ?? [10, 10, 1.5];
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

    // Until the pictures' own style has loaded, an error means they can't be shown.
    let loaded = false;
    m.on('style.load', () => {
      loaded = true;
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
    queueMicrotask(() => setMap(m));
    return () => {
      theme.disconnect();
      m.remove();
      setMap(undefined);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Show every pin the first time there are some, and whenever `fit` changes.
  const fitted = useRef<{ map: Map; fit: number }>(undefined);
  useEffect(() => {
    if (!map || !pins.length || (fitted.current?.map === map && fitted.current.fit === fit)) return;
    const first = fitted.current?.map !== map;
    fitted.current = { map, fit };
    const all = pins.reduce((b, p) => b.extend([p.lng, p.lat]), new LngLatBounds());
    const { clientWidth: w, clientHeight: h } = map.getContainer();
    const c = open.current;
    const padding = { left: 60 + c.left * w, right: 60 + c.right * w, top: 60 + c.top * h, bottom: 60 + c.bottom * h };
    map.fitBounds(all, { padding, maxZoom: 13, animate: motion && !first });
  }, [map, pins, fit, motion]);

  useEffect(() => {
    if (!map || !focus) return;
    const { clientWidth: w, clientHeight: h } = map.getContainer();
    const c = open.current;
    map.easeTo({ center: [focus.lng, focus.lat], offset: [((c.left - c.right) * w) / 2, ((c.top - c.bottom) * h) / 2], zoom: Math.max(map.getZoom(), 11), animate: motion });
  }, [map, focus?.lat, focus?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  useLine(map, styled, 'trip', line, { 'line-color': 'var(--fg)', 'line-width': 2.5, 'line-opacity': 0.7, 'line-dasharray': [1, 2] });
  useLine(map, styled, 'trail', trail, { 'line-color': 'var(--brand)', 'line-width': 4, 'line-opacity': 0.8 });

  return (
    <div className="relative isolate h-full w-full overflow-hidden rounded-[inherit]">
      <div ref={box} className={`h-full w-full ${onPick ? '[&_canvas]:!cursor-crosshair' : ''}`} />
      {map && pins.map((p) => <MapPin key={p.id} map={map} pin={p} motion={motion && !still} />)}
      {problem && (
        <div className="page-bg absolute m-3 max-w-md rounded-ctl" style={{ left: `${covered.left * 100}%`, top: `${covered.top * 100}%` }}>
          <Notice tone="warn">{problem === 'browser' ? "This browser can't show maps. Try another one." : "The map pictures can't load right now. The pins are still in the right places."}</Notice>
        </div>
      )}
    </div>
  );
}

/** A line on the map, redrawn after every new style. Colours written as var(--name) are read from the theme. */
function useLine(map: Map | undefined, styled: number, id: string, places: Place[] | null | undefined, paint: LineLayerSpecification['paint'] & { 'line-color': string }) {
  const points = JSON.stringify(places?.map((p) => [p.lng, p.lat]) ?? []);
  const { 'line-color': colour, ...rest } = paint;
  const look = JSON.stringify(rest);
  useEffect(() => {
    if (!map || !styled) return;
    const data = { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: JSON.parse(points as string) as [number, number][] } };
    const source = map.getSource<GeoJSONSource>(id);
    if (source) return void source.setData(data);
    map.addSource(id, { type: 'geojson', data });
    map.addLayer({ id, type: 'line', source: id, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { ...JSON.parse(look), 'line-color': token(String(colour).slice(4, -1)) } });
  }, [map, styled, id, points, colour, look]);
}

/** One pin. When its place changes it glides there, unless animations are off. */
function MapPin({ map, pin, motion }: { map: Map; pin: Pin; motion: boolean }) {
  const [el] = useState(() => document.createElement('div'));
  const marker = useRef<Marker>(undefined);
  const { lat, lng, z = 0 } = pin;

  useEffect(() => {
    const m = new Marker({ element: el, anchor: 'center' }).setLngLat([lng, lat]).addTo(map);
    marker.current = m;
    return () => {
      marker.current = undefined;
      m.remove();
    };
  }, [map, el]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = marker.current;
    if (!m) return;
    const from = m.getLngLat();
    if (!motion || (from.lng === lng && from.lat === lat)) return void m.setLngLat([lng, lat]);
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - start) / 1500);
      const k = t * (2 - t);
      m.setLngLat([from.lng + (lng - from.lng) * k, from.lat + (lat - from.lat) * k]);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [lat, lng, motion]);

  useEffect(() => {
    el.style.zIndex = String(z);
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
