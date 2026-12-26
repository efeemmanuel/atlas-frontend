/** Places this business knows from earlier deliveries: "opposite the yellow church" is found again. The API decides what fits; a person uses it or not. */
'use client';
import { MapPin, X } from 'lucide-react';
import { useEffect, useEffectEvent, useState } from 'react';
import { Button } from '@/components/ui';
import { api } from '@/lib/api';
import { addressLine, day } from '@/lib/format';

export interface KnownPlace {
  line1: string; city: string | null; state: string | null; latitude: number; longitude: number; source: 'office' | 'rider'; times: number; lastAt: string;
  by: 'same' | 'alike' | 'receiver'; /** Good enough to fill in by itself. */ sure: boolean;
}
export interface PlaceQuery { line1?: string; city?: string; phone?: string }

/** What is worth asking: an address of a few letters, or without one a whole phone number. */
export function placeQuery({ line1, city, phone }: { line1: string; city?: string; phone?: string }): PlaceQuery | null {
  if (line1.trim()) return line1.trim().length > 4 ? { line1: line1.trim(), ...(city?.trim() && { city: city.trim() }) } : null;
  return phone && phone.replace(/\D/g, '').length >= 10 ? { phone: phone.trim() } : null;
}

/** Looks each address up once, shortly after somebody stops typing. Gives what is known; undefined while nobody knows yet. */
export function useKnownPlaces(asked: (PlaceQuery | null)[], onFound?: (q: PlaceQuery, p: KnownPlace) => void) {
  const [known, setKnown] = useState<Record<string, KnownPlace | null>>({});
  const todo = [...new Set(asked.filter((q) => q !== null).map((q) => JSON.stringify(q)))].filter((k) => !(k in known)).slice(0, 100);
  const key = JSON.stringify(todo);
  const tell = useEffectEvent((keys: string[], got: (KnownPlace | null)[]) => {
    setKnown((k) => ({ ...k, ...Object.fromEntries(keys.map((q, i) => [q, got[i]])) }));
    keys.forEach((q, i) => got[i] && onFound?.(JSON.parse(q), got[i]));
  });
  useEffect(() => {
    const keys: string[] = JSON.parse(key);
    if (!keys.length) return;
    let current = true;
    // Knowing a place only helps: without an answer people type as always.
    const t = setTimeout(() => api<(KnownPlace | null)[]>('/deliveries/places', { method: 'POST', body: { places: keys.map((k) => JSON.parse(k)) } }).then((got) => current && tell(keys, got), () => undefined), 500);
    return () => { current = false; clearTimeout(t); };
  }, [key]);
  return (q: PlaceQuery | null) => (q ? known[JSON.stringify(q)] : undefined);
}

/** How Atlas knows. */
export const howKnown = (p: KnownPlace) => (p.times ? `${p.times === 1 ? 'One delivery' : `${p.times} deliveries`} ended there, the last on ${day(p.lastAt.slice(0, 10))}.` : 'Somebody here put it on the map before.');

/** One line below an address: use what Atlas knows, or, once it is used, leave it off again. */
export function PlaceNote({ place: p, used, onUse, onLeave }: { place: KnownPlace | null | undefined; used: boolean; onUse: (p: KnownPlace) => void; onLeave?: () => void }) {
  if (!p) return used && onLeave ? <Line used text="On the map." action="Take the pin off" icon onClick={onLeave} /> : null;
  if (used) return <Line used text={`On the map. ${howKnown(p)}`} action="Take the pin off" icon onClick={onLeave} />;
  const what = p.by === 'same' ? 'Atlas knows this place.' : p.by === 'alike' ? `Is this “${addressLine(p)}”?` : `This number got its last delivery at ${addressLine(p)}.`;
  return <Line text={`${what} ${howKnown(p)}`} action={p.by === 'same' ? 'Put it on the map' : 'Use this place'} onClick={() => onUse(p)} />;
}

function Line({ text, action, used, icon, onClick }: { text: string; action: string; used?: boolean; icon?: boolean; onClick?: () => void }) {
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
      <MapPin aria-hidden className={`h-3.5 w-3.5 shrink-0 ${used ? 'text-ok' : 'text-brand'}`} />
      <span className="min-w-0">{text}</span>
      {onClick && (icon ? <Button size="icon" variant="ghost" className="!h-6 !w-6" aria-label={action} icon={<X aria-hidden className="h-3.5 w-3.5" />} onClick={onClick} /> : <Button size="sm" variant="secondary" onClick={onClick}>{action}</Button>)}
    </div>
  );
}
