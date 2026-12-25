/** One trip in one panel: how it goes, papers, money, and everything that happened, newest first. */
'use client';
import { CircleAlert, MapPin, MessageCircle, Milestone } from 'lucide-react';
import { ReactNode } from 'react';
import { useGet } from '@/components/platform/types';
import { Badge, Button, Drawer, Fact, Facts, Notice, Skeleton, TextLink } from '@/components/ui';
import { day, exactMoney, isHidden, num, todayIn, when, words } from '@/lib/format';
import { useSession } from '@/lib/session';
import { amount, driverOf, FleetItem, nameOf, span, Trip } from './data';

interface Story {
  number: string; leftAt: string | null; deliveredAt: string | null; speedNow: number | null; speedMost: number | null; kmDriven: number; stoppedMinutes: number; waitedMinutes: number;
  /** Null: not for this person. */
  papers: { name: string; expiresAt: string | null }[] | null;
  costs: { name: string; currency: string; total: number }[] | null;
  timeline: { at: string; kind: string; title: string; detail: string | null; minutes: number | null; handled: { by: string; note: string } | null }[];
}
const Part = ({ title, children }: { title: string; children: ReactNode }) => <section className="border-t border-line pt-4"><h3 className="mb-2 text-sm font-semibold text-fg">{title}</h3>{children}</section>;
const icon = (kind: string) => (kind === 'step' ? Milestone : kind === 'message' ? MessageCircle : kind === 'visit' ? MapPin : CircleAlert);

export function StoryDrawer({ item, shipmentId, trip, onClose, onWrite }: { item: FleetItem; shipmentId: string; trip?: Trip; onClose: () => void; onWrite?: () => void }) {
  const s = useSession();
  const { data: x, error } = useGet<Story>(`/road/trips/${shipmentId}`);
  const who = driverOf(item);
  const today = todayIn(s.branding.timezone);
  return (
    <Drawer open onClose={onClose} title={nameOf(item)} footer={onWrite && <Button icon={<MessageCircle className="h-4 w-4" />} onClick={onWrite}>Message</Button>}>
      {error ? <Notice>{error}</Notice> : !x ? <Skeleton className="h-64 w-full" /> : (
        <>
          <Facts>
            <Fact label="Delivery"><TextLink href={`/shipments/${shipmentId}`}>{x.number}</TextLink></Fact>
            <Fact label="Driver">{who && <>{who.name}{who.phone && !isHidden(who.phone) && <> · <TextLink href={`tel:${who.phone}`}>{who.phone}</TextLink></>}</>}</Fact>
            <Fact label="Left">{x.leftAt && when(x.leftAt, s.branding.timezone)}</Fact>
            <Fact label="Load">{trip?.goods.length ? trip.goods.map(amount).join(', ') : null}</Fact>
          </Facts>
          <Part title="On the road">
            <Facts>
              <Fact label="Speed now">{x.speedNow != null && <span title="Worked out from where it was seen, so about right">about {x.speedNow} km/h</span>}</Fact>
              <Fact label="Fastest">{x.speedMost != null && <span title="Worked out from where it was seen, so about right">about {x.speedMost} km/h</span>}</Fact>
              <Fact label="Driven">{x.kmDriven > 0 && `${num(x.kmDriven)} km`}</Fact>
              <Fact label="Standing still">{x.stoppedMinutes > 0 && span(x.stoppedMinutes)}</Fact>
              <Fact label="At the customer">{x.waitedMinutes > 0 && span(x.waitedMinutes)}</Fact>
            </Facts>
            {x.kmDriven === 0 && x.speedNow == null && <p className="text-sm text-muted">No positions yet. They come from the driver&apos;s link while its page is open.</p>}
          </Part>
          {!!x.papers?.length && (
            <Part title="Papers">
              <ul className="space-y-1.5 text-sm">
                {x.papers.map((p) => { const over = !!p.expiresAt && p.expiresAt < today; return <li key={p.name} className="flex items-center justify-between gap-3"><span className="text-fg">{p.name}</span>{p.expiresAt ? <Badge tone={over ? 'bad' : 'ok'}>{over ? 'Expired' : 'Until'} {day(p.expiresAt)}</Badge> : <span className="text-muted">No end date</span>}</li>; })}
              </ul>
            </Part>
          )}
          {x.costs && (
            <Part title="Money">
              {x.costs.length ? <ul className="space-y-1.5 text-sm">{x.costs.map((c) => <li key={c.name + c.currency} className="flex justify-between gap-3"><span className="text-muted">{c.name}</span><span className="tabular-nums text-fg">{exactMoney(c.total, c.currency)}</span></li>)}</ul> : <p className="text-sm text-muted">No costs written down yet.</p>}
            </Part>
          )}
          <Part title="What happened">
            <ol className="space-y-3.5">
              {[...x.timeline].reverse().map((t, n) => {
                const I = icon(t.kind);
                return (
                  <li key={n} className="flex gap-3 text-sm">
                    <I aria-hidden className={`mt-0.5 h-4 w-4 shrink-0 ${['sos', 'accident', 'danger'].includes(t.kind) ? 'text-bad' : ['step', 'message', 'visit'].includes(t.kind) ? 'text-muted' : 'text-warn'}`} />
                    <div className="min-w-0">
                      <p className="font-medium text-fg">{t.title.startsWith('status:') ? words(t.title.slice(7)) : t.title}{t.minutes != null && <span className="font-normal text-muted">, {span(t.minutes)}</span>}</p>
                      {t.detail && <p className="break-words text-muted">{t.detail}</p>}
                      {t.handled && <p className="text-muted">Handled by {t.handled.by}: {t.handled.note}</p>}
                      <p className="text-xs text-muted">{when(t.at, s.branding.timezone)}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Part>
        </>
      )}
    </Drawer>
  );
}
