/** For somebody who goes along with a delivery: which ones, whom to call, and one switch that shares where they are. */
'use client';
import { statusWords } from '@/components/shipments/types';
import { ConsentWords } from '@/components/consent/consent-box';
import { useGet } from '@/components/platform/types';
import { Badge, EmptyState, Fact, Facts, Notice, PageHeader, Panel, Skeleton, TextLink } from '@/components/ui';
import { day } from '@/lib/format';
import { useSession, useSay } from '@/lib/session';
import { SharePosition } from './share-position';

interface Followed { id: string; number: string; status: string; dueBy: string | null; receiver: string | null; provider: string | null; plate: string | null; driver: string | null; driverPhone: string | null; destination: string | null; seenAt: string | null }
const LEFT = ['dispatched', 'in_transit', 'delivery_failed'];

export function FollowingPage() {
  const say = useSay();
  const s = useSession();
  const { data, error } = useGet<{ data: Followed[] }>('/following');
  const { data: consent, error: noConsent, reload } = useGet<{ words: ConsentWords | null; ask: boolean }>('/consent/location');
  const followed = data?.data;
  return (
    <div className="max-w-2xl space-y-4">
      <PageHeader title="Deliveries you go along with" subtitle="Share where you are, so the office sees the goods" />
      {(error || noConsent) && <Notice>{error || noConsent}</Notice>}
      {!followed && !error && <Panel><Skeleton className="h-40 w-full" /></Panel>}
      {followed && !followed.length && <Panel><EmptyState title="Nothing right now">When the office asks you to go along with a delivery, it shows here.</EmptyState></Panel>}
      {!!followed?.length && (followed.some((l) => LEFT.includes(l.status))
        ? (consent && <SharePosition path="/following" consent={consent.ask ? consent.words : null} agreeAt="/consent/location" onAgreed={reload} />)
        : <Notice tone="info">Nothing has left yet. You can share your place from here once the goods are on the road.</Notice>)}
      {followed?.map((l) => (
        <Panel key={l.id} title={l.number} action={<Badge status={l.status}>{statusWords(l.status)}</Badge>}>
          <Facts>
            {l.destination && <Fact label="Going to">{l.destination}</Fact>}
            {l.receiver && <Fact label={say('Receiver')}>{l.receiver}</Fact>}
            {l.dueBy && <Fact label="Expected by">{day(l.dueBy)}</Fact>}
            {l.driver && <Fact label="Rider">{l.driver}{l.driverPhone && <> · <TextLink href={`tel:${l.driverPhone}`}>{l.driverPhone}</TextLink></>}</Fact>}
            {(l.plate || l.provider) && <Fact label="Vehicle">{[l.plate, l.provider !== l.driver && l.provider].filter(Boolean).join(' · ')}</Fact>}
          </Facts>
          {s.can('shipments.view') && <p className="mt-3 text-sm"><TextLink href={`/shipments/${l.id}`}>Open the delivery</TextLink></p>}
        </Panel>
      ))}
    </div>
  );
}

/** On the dashboard, only for whoever goes along with something now. */
export function FollowingBar() {
  const s = useSession();
  const { data } = useGet<{ data: Followed[] }>(!s.platform ? '/following' : null);
  const n = data?.data.length;
  if (!n) return null;
  return <Notice tone="info" title={n === 1 ? `You go along with ${data.data[0].number}` : `You go along with ${n} deliveries`}><TextLink href="/following">Share where you are</TextLink></Notice>;
}
