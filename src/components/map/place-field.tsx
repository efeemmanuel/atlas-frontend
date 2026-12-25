/**
 * The place of a warehouse or address on the map: click the map to drop the pin, use this device's position,
 * or paste coordinates (as Google Maps copies them: "6.4541, 3.3947").
 */
'use client';
import { LocateFixed, MapPinned, X } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { Button, Input } from '@/components/ui';
import { MapView } from './lazy';
import type { Place } from './map-view';

const round = (n: number) => Number(n.toFixed(6));
const show = (p: Place | null) => (p ? `${p.lat}, ${p.lng}` : '');
function read(v: string): Place | null {
  const m = /^\s*(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)\s*$/.exec(v);
  const [lat, lng] = m ? [Number(m[1]), Number(m[2])] : [NaN, NaN];
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat: round(lat), lng: round(lng) } : null;
}

export function PlaceField({ value, onChange, pin, readOnly, radiusM, danger }: { value: Place | null; onChange: (p: Place | null) => void; pin: ReactNode; readOnly?: boolean; /** Draws a circle this wide around it. */ radiusM?: number; danger?: boolean }) {
  const [typed, setTyped] = useState(show(value));
  const [focus, setFocus] = useState(value);
  const [problem, setProblem] = useState('');
  const [finding, setFinding] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [coords, setCoords] = useState(false);

  // A pin set from outside (the address search) moves the map there.
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value && (value.lat !== focus?.lat || value.lng !== focus?.lng)) { setFocus(value); setTyped(show(value)); }
  }

  const set = (p: Place | null, move: boolean) => {
    const at = p && { lat: round(p.lat), lng: round(p.lng) };
    setTyped(show(at));
    setProblem('');
    onChange(at);
    if (move) setFocus(at);
  };
  const type = (v: string) => {
    setTyped(v);
    const p = read(v);
    setProblem(v.trim() && !p ? 'Two numbers with a comma between, e.g. 6.4541, 3.3947' : '');
    onChange(p);
    if (p) setFocus(p);
  };
  const locate = () => {
    if (!navigator.geolocation) return setProblem("This device can't share its position.");
    setFinding(true);
    navigator.geolocation.getCurrentPosition(
      (g) => { setFinding(false); set({ lat: g.coords.latitude, lng: g.coords.longitude }, true); },
      () => { setFinding(false); setProblem("Couldn't get this device's position. Click the map instead."); },
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  };

  const mapOpen = !!value || showMap || readOnly;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium text-fg">Place on the map</span>
        {!readOnly && (
          <span className="flex gap-1">
            {value && <Button size="sm" variant="ghost" icon={<X className="h-3.5 w-3.5" />} onClick={() => set(null, false)}>Remove pin</Button>}
            {!mapOpen && <Button size="sm" variant="ghost" icon={<MapPinned className="h-3.5 w-3.5" />} onClick={() => setShowMap(true)}>Pick on the map</Button>}
            <Button size="sm" variant="secondary" busy={finding} icon={<LocateFixed className="h-3.5 w-3.5" />} onClick={locate}>I am here now</Button>
          </span>
        )}
      </div>
      {mapOpen ? (
        <>
          <div className="h-56 rounded-ctl border border-line">
            <MapView gentle focus={focus} areas={value && radiusM ? [{ ...value, radiusM, danger }] : undefined} pins={value ? [{ id: 'here', ...value, label: 'The chosen place', node: pin }] : []} onPick={readOnly ? undefined : (p) => set(p, false)} />
          </div>
          {!readOnly && <p className="text-xs text-muted">{value ? 'Not quite right? Click the exact spot on the map to move the pin.' : 'Click the map where the place is.'}</p>}
        </>
      ) : (
        <p className="text-xs text-muted">No pin yet. Search the address above, use “I am here now”, or pick it on the map. Drivers use the pin to find the place.</p>
      )}
      {!readOnly && (coords || problem ? (
        <Input aria-label="Coordinates" placeholder="Paste coordinates, e.g. 6.4541, 3.3947" value={typed} onChange={(e) => type(e.target.value)} pattern="\s*-?\d+(\.\d+)?[,\s]+-?\d+(\.\d+)?\s*" title="Two numbers with a comma between, e.g. 6.4541, 3.3947" error={problem || undefined} />
      ) : (
        <button type="button" className="text-xs text-muted underline-offset-2 hover:text-fg hover:underline" onClick={() => setCoords(true)}>Enter coordinates instead</button>
      ))}
    </div>
  );
}
