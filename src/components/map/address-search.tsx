/**
 * "Search an address or place": suggestions from Photon (free, built on OpenStreetMap, like our map).
 * Only places in the business's own country are shown. Picking one hands back the street, city, state and pin.
 * What is typed here goes to photon.komoot.io, and so does an address typed by hand that has no pin yet (`FoundNote`): never a name or a phone.
 */
'use client';
import { MapPin, Search } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui';
import { CONTROL } from '@/components/ui/form';
import { useSession } from '@/lib/session';
import type { Place } from './map-view';

export interface FoundAddress { line1: string; city: string; state: string; place: Place }

const PHOTON = 'https://photon.komoot.io/api/';

interface Feature { geometry: { coordinates: [number, number] }; properties: Record<string, string | undefined> }

function toAddress(f: Feature): FoundAddress & { key: string; title: string; sub: string } {
  const p = f.properties;
  const street = [p.housenumber, p.street].filter(Boolean).join(' ');
  const line1 = p.name && p.name !== p.street ? [p.name, street].filter(Boolean).join(', ') : street || p.name || '';
  const city = p.city ?? p.town ?? p.village ?? p.district ?? p.county ?? '';
  const state = (p.state ?? '').replace(/ State$/, '');
  const [lng, lat] = f.geometry.coordinates;
  return { key: `${p.osm_type}${p.osm_id}`, title: line1 || city, sub: [line1 && city, state].filter(Boolean).join(', '), line1: line1 || city, city, state, place: { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) } };
}

/** Places in one country that fit the words, the best first. */
async function find(text: string, country: string | undefined, near: Place | null | undefined, signal: AbortSignal) {
  const url = new URL(PHOTON);
  url.searchParams.set('q', text);
  url.searchParams.set('limit', '15');
  url.searchParams.set('lang', 'en');
  if (near) { url.searchParams.set('lat', String(near.lat)); url.searchParams.set('lon', String(near.lng)); }
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(String(r.status));
  const all: Feature[] = (await r.json()).features ?? [];
  return all.filter((f) => !country || f.properties.countrycode?.toUpperCase() === country).slice(0, 6).map(toAddress);
}

/** For an address typed by hand: the place that fits it, put on the map with one tap. Only a person says it is the right one. */
export function FoundNote({ text, onUse }: { text: string; onUse: (a: FoundAddress) => void }) {
  const country = useSession().branding.country?.toUpperCase();
  const [got, setGot] = useState<{ text: string; place?: ReturnType<typeof toAddress> } | null>(null);
  useEffect(() => {
    if (text.length < 6) return;
    const stop = new AbortController();
    // Without an answer the pin is put by hand, as always.
    const wait = setTimeout(() => find(text, country, null, stop.signal).then(([place]) => setGot({ text, place }), () => undefined), 900);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [text, country]);
  const p = got?.text === text ? got.place : undefined;
  if (!p) return null;
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
      <MapPin aria-hidden className="h-3.5 w-3.5 shrink-0 text-brand" />
      <span className="min-w-0">Is this the place? <span className="text-fg">{[p.title, p.sub].filter(Boolean).join(', ')}</span></span>
      <Button size="sm" variant="secondary" onClick={() => onUse(p)}>Put it on the map</Button>
    </div>
  );
}

export function AddressSearch({ onPick, near, label = 'Find the address', placeholder = 'Search a street, shop or area, e.g. Allen Avenue Ikeja', help = 'Fills in the address and the map pin. You can still change anything below.' }: { onPick: (a: FoundAddress) => void; near?: Place | null; label?: string; placeholder?: string; help?: string }) {
  const s = useSession();
  const country = s.branding.country?.toUpperCase();
  const id = useId();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<ReturnType<typeof toAddress>[]>([]);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const text = q.trim();
    if (text.length < 3) return; // the list only shows from 3 letters
    const stop = new AbortController();
    const wait = setTimeout(async () => {
      setState('busy');
      try {
        setFound(await find(text, country, near, stop.signal));
        setActive(0);
        setState('idle');
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setState('failed');
      }
    }, 350);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [q, country, near]);

  useEffect(() => {
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, []);

  const pick = (a: ReturnType<typeof toAddress>) => { onPick(a); setQ(''); setFound([]); setOpen(false); };
  const showing = open && q.trim().length >= 3;

  return (
    <div ref={box} className="relative">
      <label className="mb-1.5 block text-sm font-medium text-fg" htmlFor={id}>{label}</label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          id={id}
          autoComplete="off"
          role="combobox"
          aria-expanded={showing}
          aria-controls={`${id}-list`}
          className={`${CONTROL} h-10 pl-9`}
          placeholder={placeholder}
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (!showing || !found.length) return;
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % found.length); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i - 1 + found.length) % found.length); }
            if (e.key === 'Enter') { e.preventDefault(); pick(found[active]); }
            if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); }
          }}
        />
      </div>
      <p className="mt-1 text-xs text-muted">{help}</p>
      {showing && (
        <div id={`${id}-list`} role="listbox" data-dropdown className="panel absolute inset-x-0 z-20 mt-1 overflow-hidden !bg-[linear-gradient(var(--surface),var(--surface)),linear-gradient(var(--bg),var(--bg))] text-sm">
          {state === 'busy' && !found.length && <p className="px-3 py-2.5 text-muted">Searching…</p>}
          {state === 'failed' && <p className="px-3 py-2.5 text-muted">Address search isn&apos;t answering. Type the address below instead.</p>}
          {state === 'idle' && !found.length && <p className="px-3 py-2.5 text-muted">No match. Try a nearby street or landmark, or type the address below.</p>}
          {found.map((a, i) => (
            <button key={a.key + i} type="button" role="option" aria-selected={i === active} onMouseEnter={() => setActive(i)} onClick={() => pick(a)} className={`flex w-full items-start gap-2 px-3 py-2.5 text-left ${i === active ? 'bg-brand/10' : ''}`}>
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <span className="min-w-0">
                <span className="block truncate text-fg">{a.title}</span>
                {a.sub && <span className="block truncate text-xs text-muted">{a.sub}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
