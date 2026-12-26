/** A message from a colleague, opened from the bell: what they wrote, and the trip as it was then. */
'use client';
import { statusWords } from '@/components/shipments/types';
import { Reply } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { VehiclePin } from '@/components/map/icons';
import { MapView } from '@/components/map/lazy';
import { useGet } from '@/components/platform/types';
import { Button, EmptyState, Fact, Facts, FormDialog, PageHeader, Panel, Skeleton, Textarea, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { clock, day, when } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

interface Message {
  id: string; text: string; at: string; seenAt: string | null; sentBy: string; to: string; mine: boolean; shipmentId: string | null;
  trip: { number: string; status: string; vehicle: string | null; driver: string | null; customer: string | null; destination: string | null; goods: string[]; arrivesAt: string | null; dueBy: string | null; position: { latitude: number; longitude: number; seenAt: string } | null } | null;
}

export function MessagePage() {
  const { id } = useParams<{ id: string }>();
  const s = useSession();
  const { data: m, error } = useGet<Message>(`/messages/${id}`);
  const [replying, setReplying] = useState(false);
  if (error) return <Panel><EmptyState title="Can't open this message">{error}</EmptyState></Panel>;
  if (!m) return <Skeleton className="h-64 w-full" />;
  const t = m.trip;
  const tz = s.branding.timezone;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title={m.mine ? `From ${m.sentBy}` : `To ${m.to}`} subtitle={`${when(m.at, tz)}${m.mine ? '' : m.seenAt ? `, read ${when(m.seenAt, tz)}` : ', not read yet'}`} actions={m.mine && <Button icon={<Reply className="h-4 w-4" />} onClick={() => setReplying(true)}>Reply</Button>} />
      <Panel><p className="whitespace-pre-wrap text-fg">{m.text}</p></Panel>
      {t && (
        <Panel title="The trip, as it was then" action={m.shipmentId && s.can('shipments.view') && <TextLink href={`/shipments/${m.shipmentId}`}>Open the delivery</TextLink>}>
          <Facts>
            <Fact label="Delivery">{t.number}, {statusWords(t.status).toLowerCase()}</Fact>
            <Fact label="Vehicle">{t.vehicle}</Fact>
            <Fact label="Rider">{t.driver}</Fact>
            <Fact label="Customer">{t.customer}</Fact>
            <Fact label="Going to">{t.destination}</Fact>
            <Fact label="Goods">{t.goods.join(', ')}</Fact>
            <Fact label="Due">{t.dueBy && day(t.dueBy)}</Fact>
            <Fact label="Arrives">{t.arrivesAt && `about ${clock(t.arrivesAt, tz)}`}</Fact>
          </Facts>
          {t.position && (
            <div className="mt-4">
              <div className="h-64 overflow-hidden rounded-ctl border border-line"><MapView gentle pins={[{ id: 'here', lat: t.position.latitude, lng: t.position.longitude, label: t.vehicle ?? 'The vehicle', node: <VehiclePin type="truck" state="on_road" /> }]} /></div>
              <p className="mt-1.5 text-xs text-muted">Seen here {when(t.position.seenAt, tz)}</p>
            </div>
          )}
        </Panel>
      )}
      {replying && <ReplyDialog m={m} onClose={() => setReplying(false)} />}
    </div>
  );
}

function ReplyDialog({ m, onClose }: { m: Message; onClose: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [text, setText] = useState('');
  const send = () => run(async () => { await api(`/messages/${m.id}/reply`, { method: 'POST', body: { text } }); toast(`Sent to ${m.sentBy}.`); onClose(); });
  return <FormDialog title={`Reply to ${m.sentBy}`} onClose={onClose} onSubmit={send} submitLabel="Send" busy={busy} error={error}><Textarea label="Message" required minLength={3} maxLength={500} rows={4} autoFocus value={text} onChange={(e) => setText(e.target.value)} /></FormDialog>;
}
