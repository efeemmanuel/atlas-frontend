/**
 * The one map every screen uses (MapLibre). Import it from ./lazy.
 *
 * Map pictures come from OpenFreeMap unless NEXT_PUBLIC_MAP_STYLE / NEXT_PUBLIC_MAP_STYLE_DARK name another
 * provider's style, so the provider can change without touching a screen. If they can't load, the pins still
 * show on a plain background.
 */
'use client';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AttributionControl, FullscreenControl, GeoJSONSource, LngLatBounds, Map, Marker, NavigationControl, setWorkerUrl, StyleSpecification } from 'maplibre-gl';
import { ReactNode, RefObject, useEffect, useRef, useState } from 'react';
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
}

const isDark = () => document.documentElement.classList.contains('dark');
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const blank = (): StyleSpecification => ({ version: 8, sources: {}, layers: [{ id: 'blank', type: 'background', paint: { 'background-color': token('--bg') } }] });

export function MapView({ pins, line, focus, onPick, gentle, fullscreen }: {
  pins: Pin[];
  /** Two points joined by a dashed line, e.g. a truck and where it is going. */
  line?: [Place, Place] | null;
  /** Moves the map here when it changes. */
  focus?: Place | null;
  /** Called with the place that was clicked. */
  onPick?: (at: Place) => void;
  /** Inside a form: scrolling the page doesn't zoom or drag the map. */
  gentle?: boolean;
  /** Adds a full-screen button for this part of the page. */
  fullscreen?: RefObject<HTMLElement | null>;
}) {
  const { branding, motion } = useSession();
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<Map>();
  const [problem, setProblem] = useState<'' | 'pictures' | 'browser'>('');
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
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
    m.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    if (fullscreen?.current) m.addControl(new FullscreenControl({ container: fullscreen.current }), 'top-right');
    m.on('click', (e) => pick.current?.({ lat: e.lngLat.lat, lng: e.lngLat.lng }));

    // Until the pictures' own style has loaded, an error means they can't be shown.
    let loaded = false;
    m.on('style.load', () => (loaded = true));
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

  // Show every pin the first time there are some.
  const fitted = useRef<Map>(undefined);
  useEffect(() => {
    if (!map || !pins.length || fitted.current === map) return;
    fitted.current = map;
    const all = pins.reduce((b, p) => b.extend([p.lng, p.lat]), new LngLatBounds());
    map.fitBounds(all, { padding: 60, maxZoom: 13, animate: false });
  }, [map, pins]);

  useEffect(() => {
    if (map && focus) map.easeTo({ center: [focus.lng, focus.lat], zoom: Math.max(map.getZoom(), 11), animate: motion });
  }, [map, focus?.lat, focus?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const [ax, ay, bx, by] = line ? [line[0].lng, line[0].lat, line[1].lng, line[1].lat] : [];
  useEffect(() => {
    if (!map) return;
    const draw = () => {
      const data = { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: ax === undefined ? [] : [[ax, ay!], [bx!, by!]] } };
      const source = map.getSource<GeoJSONSource>('trip');
      if (source) return void source.setData(data);
      map.addSource('trip', { type: 'geojson', data });
      map.addLayer({ id: 'trip', type: 'line', source: 'trip', layout: { 'line-cap': 'round' }, paint: { 'line-color': token('--fg'), 'line-width': 2.5, 'line-opacity': 0.7, 'line-dasharray': [1, 2] } });
    };
    if (map.isStyleLoaded()) draw();
    map.on('style.load', draw); // a new style (light / dark) starts without it
    return () => void map.off('style.load', draw);
  }, [map, ax, ay, bx, by]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-[inherit]">
      <div ref={box} className={`h-full w-full ${onPick ? '[&_canvas]:!cursor-crosshair' : ''}`} />
      {map && pins.map((p) => <MapPin key={p.id} map={map} pin={p} motion={motion} />)}
      {problem && (
        <div className="page-bg absolute left-3 top-3 max-w-[calc(100%-5rem)] rounded-ctl">
          <Notice tone="warn">{problem === 'browser' ? "This browser can't show maps. Try another one." : "The map pictures can't load right now. The pins are still in the right places."}</Notice>
        </div>
      )}
    </div>
  );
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
      <button type="button" title={pin.label} aria-label={pin.label} className="block cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand" onClick={(e) => { e.stopPropagation(); pin.onClick!(); }}>{pin.node}</button>
    ) : (
      <span title={pin.label} role="img" aria-label={pin.label}>{pin.node}</span>
    ),
    el,
  );
}
