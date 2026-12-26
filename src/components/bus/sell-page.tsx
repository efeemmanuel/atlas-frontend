/** Selling seats: press them on the bus, write who sits there, and say how they paid. */
'use client';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Fact, Facts, FormPage, FormSection, Input, Notice, Panel, Segmented, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { exactMoney, when } from '@/lib/format';
import { useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Seats } from './seats';
import { SoldDialog, SoldTicket } from './dialogs';
import { FullTrip, PAID, PaidBy, way } from './types';

interface Who { seat: number; name: string; phone: string; kinName: string; kinPhone: string }
const nobody = (seat: number): Who => ({ seat, name: '', phone: '', kinName: '', kinPhone: '' });

export function SellPage({ id, seat, onClose, onDone }: { id: string; seat?: number; onClose: () => void; onDone: () => void }) {
  const { data: t, error } = useGet<FullTrip>(`/bus-trips/${id}`);
  if (error) return <Notice>{error}</Notice>;
  if (!t) return <Panel><Skeleton className="h-80 w-full" /></Panel>;
  if (!t.you.sell) return <Notice tone="warn">Seats of this trip can&apos;t be sold any more, or not by you.</Notice>;
  return <Fields trip={t} seat={seat} onClose={onClose} onDone={onDone} />;
}

function Fields({ trip, seat, onClose, onDone }: { trip: FullTrip; seat?: number; onClose: () => void; onDone: () => void }) {
  const s = useSession();
  const [t, setT] = useState(trip);
  const taken = new Set(t.passengers.filter((p) => p.status !== 'cancelled').map((p) => p.seat));
  const first = seat && !taken.has(seat) && seat <= t.seats ? seat : undefined;
  const { f, set, dirty } = useForm({ who: (first ? [nobody(first)] : []) as Who[], paid: 'cash' as PaidBy | 'later' });
  const [sold, setSold] = useState<SoldTicket[] | null>(null);
  const [asks, setAsks] = useState('');
  const { busy, error, setError, run } = useSave();
  const cur = s.branding.currency, sum = exactMoney((t.fare ?? 0) * f.who.length, cur);
  const press = (n: number) => { setAsks(''); set({ who: f.who.some((w) => w.seat === n) ? f.who.filter((w) => w.seat !== n) : [...f.who, nobody(n)].sort((a, b) => a.seat - b.seat) }); };
  const write = (n: number, c: Partial<Who>) => set({ who: f.who.map((w) => (w.seat === n ? { ...w, ...c } : w)) });
  const save = () => {
    if (!f.who.length) return setAsks('Press a free seat on the bus first.');
    return run(async () => {
      try {
        const r = await api<{ tickets: SoldTicket[] }>(`/bus-trips/${t.id}/tickets`, { method: 'POST', body: { passengers: f.who.map((w) => Object.fromEntries(Object.entries(w).filter(([, v]) => v !== ''))), ...(f.paid !== 'later' && { paidBy: f.paid }) } });
        setSold(r.tickets.map((k) => ({ ...k, phone: f.who.find((w) => w.seat === k.seat)?.phone || null })));
      } catch (e) {
        // Somebody else was faster: show the bus as it is now, and keep what was typed.
        const now = await api<FullTrip>(`/bus-trips/${t.id}`).catch(() => null);
        if (now) setT(now);
        throw e;
      }
    });
  };
  const gone = f.who.filter((w) => taken.has(w.seat));
  const bus = <Seats seats={t.seats} passengers={t.passengers} chosen={f.who.map((w) => w.seat)} only="free" onSeat={(n) => { setError(''); press(n); }} />;
  return (
    <>
      <FormPage
        back={{ href: `/trips/${t.id}`, label: t.number }} title="Sell tickets" onClose={onClose} onSubmit={save} busy={busy} error={error || asks} dirty={dirty && !sold}
        submitLabel={f.who.length ? `Sell ${f.who.length} ${f.who.length === 1 ? 'seat' : 'seats'}` : 'Sell'}
        summary={
          <Panel title="The trip">
            <Facts>
              <Fact label="From">{t.from.name}, {t.from.city}</Fact><Fact label="To">{t.to.name}, {t.to.city}</Fact>
              <Fact label="Leaves">{when(t.departsAt, s.branding.timezone)}</Fact><Fact label="Free seats">{t.seats - taken.size}</Fact>
              <Fact label="Fare">{exactMoney(t.fare, cur)}</Fact><Fact label="To pay">{f.who.length > 0 && sum}</Fact>
            </Facts>
          </Panel>
        }
      >
        <FormSection title="Which seats" hint={`${way(t)}, ${when(t.departsAt, s.branding.timezone)}. Press every seat you are selling.`}>{bus}</FormSection>
        {gone.length > 0 && <Notice tone="warn" title={`Seat ${gone.map((w) => w.seat).join(', ')} was just sold`}>Choose another one for {gone.map((w) => w.name || 'this passenger').join(', ')}.
          <span className="mt-2 flex flex-wrap gap-3">{gone.map((w) => { const free = Array.from({ length: t.seats }, (_, i) => i + 1).find((n) => !taken.has(n) && !f.who.some((x) => x.seat === n)); return free && <button key={w.seat} type="button" className="font-medium underline" onClick={() => set({ who: f.who.map((x) => (x.seat === w.seat ? { ...x, seat: free } : x)) })}>Move to seat {free}</button>; })}</span></Notice>}
        {f.who.length > 0 && (
          <FormSection title={f.who.length === 1 ? 'Who travels' : 'Who travels on each seat'}>
            {f.who.map((w) => (
              <fieldset key={w.seat} className="space-y-3 rounded-ctl border border-line p-4">
                <legend className="px-1.5 text-sm font-semibold text-fg">Seat {w.seat}</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Full name" required minLength={2} maxLength={120} value={w.name} onChange={(e) => write(w.seat, { name: e.target.value })} />
                  <Input label="Phone (optional)" type="tel" maxLength={20} help="To send them the ticket." value={w.phone} onChange={(e) => write(w.seat, { phone: e.target.value })} />
                  <Input label="Next of kin (optional)" maxLength={120} help="Who to call if something happens." value={w.kinName} onChange={(e) => write(w.seat, { kinName: e.target.value })} />
                  <Input label="Next of kin's phone (optional)" type="tel" maxLength={20} value={w.kinPhone} onChange={(e) => write(w.seat, { kinPhone: e.target.value })} />
                </div>
              </fieldset>
            ))}
          </FormSection>
        )}
        <FormSection title="How they paid" hint="Who hasn't paid keeps the seat, but can't get on the bus.">
          <Segmented label="How they paid" value={f.paid} onChange={(paid) => set({ paid })} items={[...(Object.keys(PAID) as PaidBy[]).map((k) => ({ value: k, label: PAID[k] })), { value: 'later', label: 'Not yet' }]} />
          {f.who.length > 0 && <p className="text-sm text-fg">{f.paid === 'later' ? 'Still to pay' : 'You take'} <span className="font-semibold tabular-nums">{sum}</span></p>}
        </FormSection>
      </FormPage>
      {sold && <SoldDialog trip={t} tickets={sold} onClose={onDone} />}
    </>
  );
}
