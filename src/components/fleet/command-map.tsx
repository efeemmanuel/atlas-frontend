/**
 * The command center map (MapLibre with OpenFreeMap tiles, no key).
 * Vehicle dots at their last reported position, square marks for locations,
 * and a dashed line from a vehicle on a trip to its delivery address.
 */
'use client';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoJSONSource, Map as MlMap, Marker } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';

export interface CcVehicle {
  id: string;
  code: string;
  registration: string;
  type: string;
  name: string | null;
  availability: 'available' | 'on_trip' | 'unavailable';
  driverName: string | null;
  shipment: { id: string; number: string; status: string; receiverName: string | null; expectedTo: string | null; destination: { text: string; latitude: number | null; longitude: number | null } | null } | null;
  position: { latitude: number; longitude: number; at: string } | null;
}
export interface CcLocation { id: string; code: string; name: string; latitude: number; longitude: number }

const LAGOS: [number, number] = [3.3792, 6.5244];
const TONE: Record<CcVehicle['availability'], string> = { on_trip: '#3b82f6', available: '#22c55e', unavailable: '#94a3b8' };
const style = (dark: boolean) => `https://tiles.openfreemap.org/styles/${dark ? 'dark' : 'positron'}`;
const isDark = () => document.documentElement.classList.contains('dark');
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function CommandMap({ vehicles, locations, focus, onPick }: { vehicles: CcVehicle[]; locations: CcLocation[]; focus: string | null; onPick: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const marks = useRef<Marker[]>([]);
  const byId = useRef(new Map<string, Marker>());
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const fitted = useRef(false);

  // Make the map once; follow the app's light/dark switch.
  useEffect(() => {
    let gone = false;
    let watch: MutationObserver | undefined;
    import('maplibre-gl').then((ml) => {
      if (gone || !box.current) return;
      ml.setWorkerUrl('/maplibre-gl-worker.mjs');
      const m = new ml.Map({ container: box.current, style: style(isDark()), center: LAGOS, zoom: 10, attributionControl: { compact: true } });
      m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
      m.on('load', () => setReady(true));
      m.on('error', (e) => { if (!m.loaded() && String(e.error?.message ?? '').match(/fetch|network|style/i)) setFailed(true); });
      map.current = m;
      let dark = isDark();
      watch = new MutationObserver(() => {
        if (isDark() === dark) return;
        dark = isDark();
        m.setStyle(style(dark));
      });
      watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    });
    return () => {
      gone = true;
      watch?.disconnect();
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // Draw markers and trip lines whenever the data changes (and after a style switch).
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    let cancelled = false;
    import('maplibre-gl').then((ml) => {
      if (cancelled) return;
      marks.current.forEach((x) => x.remove());
      marks.current = [];
      byId.current.clear();

      for (const l of locations) {
        const el = document.createElement('div');
        el.className = 'cc-loc';
        el.title = l.name;
        el.innerHTML = `<span>${esc(l.code)}</span>`;
        marks.current.push(new ml.Marker({ element: el }).setLngLat([l.longitude, l.latitude]).setPopup(new ml.Popup({ offset: 12 }).setHTML(`<b>${esc(l.name)}</b><br/><small>Warehouse</small>`)).addTo(m));
      }

      const lines: GeoJSON.Feature[] = [];
      for (const v of vehicles) {
        const dest = v.shipment?.destination;
        if (dest?.latitude != null && dest.longitude != null) {
          const el = document.createElement('div');
          el.className = 'cc-dest';
          el.title = dest.text;
          marks.current.push(new ml.Marker({ element: el }).setLngLat([dest.longitude, dest.latitude]).setPopup(new ml.Popup({ offset: 8 }).setHTML(`<b>${esc(v.shipment!.number)}</b><br/>${esc(v.shipment!.receiverName ?? '')}<br/><small>${esc(dest.text)}</small>`)).addTo(m));
          if (v.position) lines.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[v.position.longitude, v.position.latitude], [dest.longitude, dest.latitude]] } });
        }
        if (!v.position) continue;
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'cc-veh';
        el.style.setProperty('--tone', TONE[v.availability]);
        el.setAttribute('aria-label', `${v.registration}, ${v.availability.replace('_', ' ')}`);
        el.innerHTML = `<span></span>`;
        el.addEventListener('click', () => onPick(v.id));
        const popup = new ml.Popup({ offset: 14 }).setHTML(
          `<b>${esc(v.registration)}</b>${v.name ? ` · ${esc(v.name)}` : ''}<br/>${v.driverName ? `${esc(v.driverName)}<br/>` : ''}${v.shipment ? `${esc(v.shipment.number)} · ${esc(v.shipment.status.replace('_', ' '))}<br/>` : ''}<small>Last seen ${esc(new Date(v.position.at).toLocaleString())}</small>`,
        );
        const mk = new ml.Marker({ element: el }).setLngLat([v.position.longitude, v.position.latitude]).setPopup(popup).addTo(m);
        marks.current.push(mk);
        byId.current.set(v.id, mk);
      }

      const draw = () => {
        const data: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: lines };
        const src = m.getSource('trips') as GeoJSONSource | undefined;
        if (src) src.setData(data);
        else {
          m.addSource('trips', { type: 'geojson', data });
          m.addLayer({ id: 'trips', type: 'line', source: 'trips', paint: { 'line-color': '#3b82f6', 'line-width': 2, 'line-dasharray': [2, 2], 'line-opacity': 0.8 } });
        }
      };
      if (m.isStyleLoaded()) draw();
      m.on('style.load', draw);

      if (!fitted.current) {
        const pts = [...vehicles.filter((v) => v.position).map((v) => [v.position!.longitude, v.position!.latitude]), ...locations.map((l) => [l.longitude, l.latitude])] as [number, number][];
        if (pts.length) {
          fitted.current = true;
          const b = pts.reduce((acc, p) => acc.extend(p), new ml.LngLatBounds(pts[0], pts[0]));
          m.fitBounds(b, { padding: 60, maxZoom: 13, duration: 0 });
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [vehicles, locations, ready, onPick]);

  // Fly to a vehicle picked from the list.
  useEffect(() => {
    const mk = focus ? byId.current.get(focus) : undefined;
    if (!mk || !map.current) return;
    map.current.flyTo({ center: mk.getLngLat(), zoom: Math.max(map.current.getZoom(), 13) });
    if (!mk.getPopup()?.isOpen()) mk.togglePopup();
  }, [focus]);

  return (
    <div className="relative h-full min-h-[420px] w-full overflow-hidden rounded-panel">
      <div ref={box} className="h-full min-h-[420px] w-full" />
      {failed && <div className="absolute inset-0 flex items-center justify-center bg-surface text-sm text-muted">The map could not load. Check the internet connection.</div>}
    </div>
  );
}
