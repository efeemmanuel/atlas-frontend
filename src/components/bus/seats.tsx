/** The seats of a bus, numbered from the front: who sits where, and which ones are free. */
import { Passenger } from './types';

type Look = 'free' | 'chosen' | 'paid' | 'unpaid' | 'boarded' | 'missed';
const LOOK: Record<Look, string> = {
  free: 'border-edge bg-surface text-fg hover:border-brand', chosen: 'border-brand bg-brand text-brand-fg', paid: 'border-info/40 bg-info/12 text-info', unpaid: 'border-warn/50 bg-warn/12 text-warn',
  boarded: 'border-ok/40 bg-ok/14 text-ok', missed: 'border-line bg-surface-2 text-muted line-through',
};
const SAID: Record<Look, string> = { free: 'Free', chosen: 'Chosen', paid: 'Paid', unpaid: 'Not paid', boarded: 'On the bus', missed: 'Missed it' };
const lookOf = (p?: Passenger): Look => (!p ? 'free' : p.status === 'boarded' ? 'boarded' : p.status === 'missed' ? 'missed' : p.paidAt ? 'paid' : 'unpaid');

export function Seats({ seats, passengers, chosen = [], onSeat, only }: { seats: number; passengers: Passenger[]; chosen?: number[]; onSeat?: (seat: number, who?: Passenger) => void; /** Which ones can be pressed. */ only?: 'free' | 'taken' }) {
  const by = new Map(passengers.filter((p) => p.status !== 'cancelled').map((p) => [p.seat, p]));
  // A small bus has two seats and one across the aisle; a big one two and two.
  const left = 2, across = seats <= 18 ? 3 : 4;
  const rows = Array.from({ length: Math.ceil(seats / across) }, (_, r) => Array.from({ length: across }, (_, c) => r * across + c + 1).filter((n) => n <= seats));
  const seen = [...new Set([...(chosen.length ? ['chosen' as const] : []), ...Array.from({ length: seats }, (_, i) => lookOf(by.get(i + 1)))])];
  const seat = (n: number) => {
    const who = by.get(n), look = chosen.includes(n) ? 'chosen' : lookOf(who);
    const off = !onSeat || (only === 'free' && !!who) || (only === 'taken' && !who);
    return (
      <button key={n} type="button" disabled={off} aria-pressed={only === 'free' ? chosen.includes(n) : undefined} onClick={() => onSeat?.(n, who)} aria-label={`Seat ${n}, ${who ? `${who.name}, ${SAID[look].toLowerCase()}` : SAID[look].toLowerCase()}`}
        className={`flex h-11 w-11 items-center justify-center rounded-ctl border text-sm font-semibold tabular-nums outline-none transition focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-default ${LOOK[look]}`}>
        {n}
      </button>
    );
  };
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="rounded-panel border border-line bg-surface-2/50 px-5 pb-5 pt-3">
        <p className="mb-3 border-b border-line pb-2 text-center text-[11px] font-medium uppercase tracking-wider text-muted">Front</p>
        <div className="space-y-2">
          {rows.map((r) => <div key={r[0]} className="flex justify-between gap-7"><span className="flex gap-2">{r.slice(0, left).map(seat)}</span><span className="flex gap-2">{r.slice(left).map(seat)}</span></div>)}
        </div>
      </div>
      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs text-muted">
        {seen.map((k) => <li key={k} className="flex items-center gap-1.5"><span aria-hidden className={`h-3.5 w-3.5 rounded border ${LOOK[k]}`} />{SAID[k]}</li>)}
      </ul>
    </div>
  );
}
