/**
 * What the driver of a bus opens on their phone, without signing in: who is on the bus, leaving and arriving, where they are, and help.
 * One thing to do at a time, with the biggest button. Names and seats only: no phone numbers, no money.
 */
'use client';
import { BusFront, Check } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useLive } from '@/components/command/data';
import type { ConsentWords } from '@/components/consent/consent-box';
import { RoadHelp } from '@/components/shipments/road-help';
import { SharePosition } from '@/components/shipments/share-position';
import { Badge, Button, Confirm, EmptyState, Fact, Facts, Notice, Panel, Skeleton } from '@/components/ui';
import { DEFAULT_BRAND } from '@/lib/appearance';
import { api } from '@/lib/api';
import { clock } from '@/lib/format';
import { useSave } from '@/lib/records';
import { dayOf, TripBadge, TripStatus } from './types';

interface Place { name: string; city: string; address: string | null }
interface Rider { id: string; seat: number; name: string; paid: boolean; boarded: boolean }
interface Page {
  business: { name: string; brandColor: string | null; timezone: string };
  office: { phone: string | null; country: string };
  trip: {
    number: string; status: TripStatus; late: boolean; departsAt: string; departedAt: string | null; arrivedAt: string | null; arrivesAt: string; seats: number; sold: number; boarded: number; note: string | null; cancelReason: string | null;
    from: Place; to: Place; vehicle: { registration: string } | null; driver: string | null; passengers: Rider[];
  };
  /** What can be done now, as the API says. */
  you: { startBoarding: boolean; board: boolean; depart: boolean; arrive: boolean; share: boolean; report: boolean };
  consent: ConsentWords | null;
}

export function DriverPage() {
  const { token } = useParams<{ token: string }>();
  const path = `/bus-driver/${token}`;
  const [version, setVersion] = useState(0);
  const { data, error } = useLive<Page>(path, 20, version);
  const [mine, setMine] = useState<{ on: Page | undefined; page: Page }>();
  // What an action answered counts until the next time it is asked again.
  const x = mine && mine.on === data ? mine.page : data;
  const [asking, setAsking] = useState<'depart' | 'arrive' | null>(null);
  const [doing, setDoing] = useState('');
  const { busy, error: failed, run } = useSave();
  const brand = x?.business.brandColor;
  useEffect(() => {
    if (x) document.documentElement.style.setProperty('--brand', brand ?? DEFAULT_BRAND);
  }, [x, brand]);
  const act = (what: string, body?: object) => {
    setAsking(null);
    setDoing(what);
    return run(async () => { setMine({ on: data, page: await api<Page>(`${path}/${what}`, { method: 'POST', body }) }); setVersion((v) => v + 1); });
  };

  // A closed link stays closed, also when the page was open before.
  if (!x || /link does not work/.test(error)) return error ? <Panel><EmptyState title="Can't open this trip" action={<Button variant="secondary" onClick={() => setVersion(version + 1)}>Try again</Button>}>{error}</EmptyState></Panel> : <Panel><Skeleton className="h-64 w-full" /></Panel>;
  const { trip: t, you, business: b } = x;
  const at = (d: string) => clock(d, b.timezone);
  const away = t.passengers.filter((p) => !p.boarded);
  const over = ['arrived', 'cancelled'].includes(t.status);

  return (
    <div className="space-y-4">
      {error && <Notice tone="warn">No connection right now. This is the last we heard.</Notice>}
      <Panel>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0"><p className="text-sm text-muted">{b.name}{t.driver && `, for ${t.driver}`}</p><h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-fg">{t.from.name} to {t.to.name}</h1></div>
          <TripBadge trip={t} />
        </div>
        <Facts>
          <Fact label={t.departedAt ? 'Left' : 'Leaves'}>{t.departedAt ? at(t.departedAt) : `${at(t.departsAt)}, ${dayOf(t.departsAt, b.timezone)}`}</Fact>
          <Fact label={t.arrivedAt ? 'Arrived' : 'There about'}>{t.status !== 'cancelled' && at(t.arrivedAt ?? t.arrivesAt)}</Fact>
          <Fact label="Bus">{t.vehicle?.registration}</Fact><Fact label="Trip">{t.number}</Fact>
          <Fact label="From">{[t.from.address, t.from.city].filter(Boolean).join(', ')}</Fact><Fact label="To">{[t.to.address, t.to.city].filter(Boolean).join(', ')}</Fact>
        </Facts>
        {t.note && !over && <p className="mt-5 whitespace-pre-line border-t border-line pt-4 text-sm text-fg">{t.note}</p>}
      </Panel>
      {failed && <Notice>{failed}</Notice>}
      {t.status === 'arrived' && <Panel><EmptyState title="You have arrived">Thank you. The bus and you are free for another trip. You can close this page.</EmptyState></Panel>}
      {t.status === 'cancelled' && <Notice title="This trip was cancelled">{`${t.cancelReason ? `${t.cancelReason.replace(/[.\s]+$/, '')}. ` : ''}Ask the office what comes next.`}</Notice>}
      {t.status === 'scheduled' && !t.vehicle && <Notice tone="warn">No bus is chosen yet. Ask the office.</Notice>}

      {you.startBoarding && <Button size="lg" className="w-full" busy={busy} onClick={() => act('boarding')}>Start boarding</Button>}
      {you.share && <SharePosition path={path} consent={x.consent} agreeAt={`${path}/agree`} onAgreed={() => setVersion(version + 1)} help="The office and the passengers on this bus see where you are and when you arrive. You can turn it off at any time." once="Only want to send it once? Tap the button. You can do that at every stop." />}

      {!over && (
        <Panel title={t.status === 'departed' ? 'On the bus' : 'Passengers'} pad={false} action={<span className="text-sm text-muted">{t.status === 'departed' ? t.boarded : `${t.boarded} of ${t.sold} on the bus`}</span>}>
          {t.passengers.length ? (
            <ul className="divide-y divide-line border-t border-line">
              {t.passengers.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                  <span aria-label={`Seat ${p.seat}`} className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-ctl font-semibold tabular-nums ${p.boarded ? 'bg-brand text-brand-fg' : 'bg-surface-2 text-fg'}`}>{p.seat}</span>
                  <span className="min-w-0 flex-1 break-words font-medium text-fg">{p.name}</span>
                  {!p.paid ? <Badge tone="warn">Not paid</Badge>
                    : you.board && <Button variant={p.boarded ? 'ghost' : 'secondary'} busy={busy && doing === `tickets/${p.id}/board`} disabled={busy} aria-label={p.boarded ? `${p.name} is not on it` : `${p.name} gets on`} icon={p.boarded ? <Check className="h-4 w-4" /> : undefined} onClick={() => act(`tickets/${p.id}/board`, { boarded: !p.boarded })}>{p.boarded ? 'On the bus' : 'Get on'}</Button>}
                </li>
              ))}
            </ul>
          ) : <EmptyState title="No seat is sold yet">Passengers show here as soon as the office sells a seat.</EmptyState>}
          {!t.departedAt && t.passengers.some((p) => !p.paid) && <p className="border-t border-line px-4 py-3 text-xs text-muted">Who hasn&apos;t paid can&apos;t get on. The ticket office writes the payment down, and it shows here.</p>}
        </Panel>
      )}

      {you.depart && <Button size="lg" className="w-full" icon={<BusFront className="h-4 w-4" />} disabled={!t.boarded || busy} busy={busy && doing === 'depart'} onClick={() => setAsking('depart')}>{t.boarded ? 'We are leaving' : 'Nobody is on the bus yet'}</Button>}
      {you.arrive && <Button size="lg" className="w-full" icon={<Check className="h-4 w-4" />} disabled={busy} busy={busy && doing === 'arrive'} onClick={() => setAsking('arrive')}>We have arrived</Button>}
      {you.report && <RoadHelp path={path} office={x.office} />}

      <Confirm open={asking === 'depart'} onClose={() => setAsking(null)} onConfirm={() => act('depart')} title="Are you leaving now?" confirmLabel="Yes, we are leaving">
        {t.boarded} {t.boarded === 1 ? 'passenger is' : 'passengers are'} on the bus. {away.length > 0 && <>{away.length === 1 ? `${away[0].name} is not, and is` : `${away.length} are not, and are`} written down as having missed it. </>}After this nobody else can get on.
      </Confirm>
      <Confirm open={asking === 'arrive'} onClose={() => setAsking(null)} onConfirm={() => act('arrive')} title={`Are you at ${t.to.name}?`} confirmLabel="Yes, we have arrived">The trip ends here, and your position is not shared any more.</Confirm>
    </div>
  );
}
