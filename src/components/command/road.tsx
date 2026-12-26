/** What happens on the road, for the command center: the list of what needs somebody, what will be late, and an SOS. */
'use client';
import { BellOff, Check, Crosshair, MessageCircle, Phone, Siren } from 'lucide-react';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { alarm } from '@/components/notifications/sound';
import { Badge, Button, EmptyState, FormDialog, Notice, Skeleton, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, clock, day, isHidden } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { driverOf, FleetItem, useLive, withQuery } from './data';

export interface Attention {
  id: string; kind: string; tone: 'bad' | 'warn' | 'info'; title: string; why: string; at: string | null;
  /** What to pick on the map. */
  itemId: string; shipmentId: string | null;
  /** A bus with passengers. */
  tripId: string | null;
  /** Can be marked as handled. */
  eventId: string | null;
}
/** Opens the question what was done, or nothing for who may not. */
export type OnHandle = (a: Attention) => (() => void) | undefined;
/** Writing to somebody about a delivery, with the ready message that fits. */
export interface Writing { shipmentId?: string; to?: 'customer' | 'team'; ready?: string }
/** The customer should hear about these; about the others the driver is asked first. */
const TELL: Record<string, string> = { late: 'late', late_ahead: 'late', breakdown: 'trouble', accident: 'trouble' };

export const useAttention = (on: boolean, version: number) => {
  const s = useSession();
  return useLive<{ data: Attention[] }>(on ? withQuery('/road/attention', { branchId: s.branchId }) : null, 10, version);
};
const phoneOf = (items: FleetItem[], id: string) => {
  const i = items.find((x) => x.id === id);
  const who = i && driverOf(i);
  return who?.phone && !isHidden(who.phone) ? { name: who.name, phone: who.phone } : null;
};
const Call = ({ who, big }: { who: { name: string; phone: string }; big?: boolean }) => (
  <a href={`tel:${who.phone}`} aria-label={`Call ${who.name}`} className={`inline-flex items-center gap-1.5 rounded-ctl border border-edge bg-surface font-medium text-fg outline-none hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brand ${big ? 'h-9 px-3.5 text-sm' : 'h-7 px-2.5 text-xs'}`}><Phone className="h-3.5 w-3.5" aria-hidden />Call{big ? ` ${who.name}` : ''}</a>
);

/** Everything that needs somebody, worst first, with what to do beside it. */
export function AttentionList({ got, items, picked, onPick, onWrite, onHandle }: { got: { data?: { data: Attention[] }; error: string; loading: boolean }; items: FleetItem[]; picked: string | null; onPick: (id: string) => void; onWrite?: (w: Writing) => void; onHandle: OnHandle }) {
  if (got.loading) return <div className="space-y-2 p-3"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>;
  if (!got.data) return <div className="p-3"><Notice>{got.error}</Notice></div>;
  if (!got.data.data.length) return <EmptyState title="All is well">Long stops, detours, who runs late and what drivers report show up here.</EmptyState>;
  return (
    <ul className="h-full divide-y divide-line overflow-y-auto border-t border-line">
      {got.data.data.map((a) => {
        const who = phoneOf(items, a.itemId);
        const tell = TELL[a.kind];
        return (
          <li key={a.id} className={`px-3.5 py-2.5 ${picked === a.itemId ? 'bg-surface-2' : ''}`}>
            <button type="button" onClick={() => picked !== a.itemId && onPick(a.itemId)} className="flex w-full items-start gap-2.5 text-left outline-none focus-visible:underline">
              <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${a.tone === 'bad' ? 'bg-bad' : a.tone === 'warn' ? 'bg-warn' : 'bg-info'}`} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-fg">{a.title}</span>
                <span className="line-clamp-3 text-xs text-muted">{a.why}</span>
              </span>
            </button>
            <div className="mt-2 flex flex-wrap gap-1.5 pl-[18px] empty:hidden">
              {who && <Call who={who} />}
              {onWrite && a.shipmentId && <Button size="sm" variant="secondary" icon={<MessageCircle className="h-3.5 w-3.5" />} onClick={() => onWrite({ shipmentId: a.shipmentId!, to: tell ? 'customer' : 'team', ready: tell ?? 'check' })}>{tell ? 'Tell the customer' : 'Ask a colleague'}</Button>}
              {a.eventId && onHandle(a) && <Button size="sm" variant="ghost" icon={<Check className="h-3.5 w-3.5" />} onClick={onHandle(a)}>Handled</Button>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** What was done about it, for whoever looks later. */
export function HandleDialog({ about, onClose, onDone }: { about: Attention; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [note, setNote] = useState('');
  const save = () => run(async () => { await api(about.tripId ? `/bus-trips/${about.tripId}/problems/${about.eventId}/handled` : `/road/events/${about.eventId}/handle`, { method: 'POST', body: { note } }); toast('Noted. It is off the list.'); onDone(); });
  return (
    <FormDialog title={about.title} onClose={onClose} onSubmit={save} submitLabel="Mark as handled" busy={busy} error={error}>
      <p className="text-sm text-muted">{about.why}</p>
      <Textarea label="What was done?" required minLength={3} maxLength={300} rows={3} autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="Called the driver. A tyre was changed and he drives on." help={about.kind === 'off_route' ? 'The road it takes now becomes the planned one.' : 'It stays in the story of this trip.'} />
    </FormDialog>
  );
}

/** An SOS stays on top, with a sound, until somebody has handled it. The first time it is seen the map goes there. */
export function SosBar({ list, items, onPick, onHandle }: { list: Attention[]; items: FleetItem[]; onPick: (id: string) => void; onHandle: OnHandle }) {
  const [quiet, setQuiet] = useState<string[]>([]);
  const sos = list.filter((a) => a.kind === 'sos');
  const loud = sos.some((a) => !quiet.includes(a.id));
  const seen = useRef(new Set<string>());
  useEffect(() => {
    const fresh = sos.find((a) => !seen.current.has(a.id));
    sos.forEach((a) => seen.current.add(a.id));
    if (fresh) onPick(fresh.itemId);
  });
  useEffect(() => {
    if (!loud) return;
    alarm();
    const t = setInterval(alarm, 3000);
    return () => clearInterval(t);
  }, [loud]);
  if (!sos.length) return null;
  return (
    <div role="alert" className="space-y-2">
      {sos.map((a) => {
        const who = phoneOf(items, a.itemId);
        return (
          <div key={a.id} className="panel solid flex flex-wrap items-center gap-x-4 gap-y-2 border-2 !border-bad p-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ctl bg-bad text-white"><Siren className="h-5 w-5" aria-hidden /></span>
            <div className="min-w-0 flex-1 basis-48">
              <p className="font-semibold text-fg">{a.title}</p>
              <p className="text-sm text-muted">{a.why}{a.at && !a.why.startsWith('Reported') ? ` · ${ago(a.at)}` : ''}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {who && <Call who={who} big />}
              <Button variant="secondary" size="sm" icon={<Crosshair className="h-4 w-4" />} onClick={() => onPick(a.itemId)}>Show</Button>
              {!quiet.includes(a.id) && <Button variant="ghost" size="sm" icon={<BellOff className="h-4 w-4" />} onClick={() => setQuiet([...quiet, a.id])}>Stop the sound</Button>}
              {onHandle(a) && <Button size="sm" icon={<Check className="h-4 w-4" />} onClick={onHandle(a)}>Handled</Button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface Due { id: string; number: string; itemId: string; receiver: string | null; truck: string | null; dueBy: string; verdict: 'will_be_late' | 'late' | 'tight' | 'unknown' | 'in_time'; arrivesAt: string | null; leaveBy: string | null; rough: boolean }
const VERDICT = { will_be_late: ['Will be late', 'bad'], late: ['Late', 'bad'], tight: ['Tight', 'warn'], unknown: ['Not known', 'neutral'], in_time: ['In time', 'ok'] } as const;

/** Deliveries due by today, before they are late. The API says whether each will make it, and when it can't tell. */
export function Next({ version, onPick, onWrite }: { version: number; onPick: (id: string) => void; onWrite?: (w: Writing) => void }) {
  const s = useSession();
  const got = useLive<{ data: Due[] }>(withQuery('/road/ahead', { branchId: s.branchId }), 60, version);
  if (got.loading) return <div className="space-y-2 p-3"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>;
  if (!got.data) return <div className="p-3"><Notice>{got.error}</Notice></div>;
  if (!got.data.data.length) return <EmptyState title="Nothing is due today" />;
  const time = (t: string) => clock(t, s.branding.timezone);
  const line = (x: Due): ReactNode => (x.verdict === 'late' ? `Was due ${day(x.dueBy)}` : x.arrivesAt ? `Arrives about ${time(x.arrivesAt)}` : x.leaveBy ? (x.verdict === 'will_be_late' ? `Should have left by ${time(x.leaveBy)}` : `Has to leave by ${time(x.leaveBy)}`) : 'No time yet: a place has no pin, or no position is shared');
  return (
    <ul className="h-full divide-y divide-line overflow-y-auto border-t border-line">
      {got.data.data.map((x) => (
        <li key={x.id} className="flex items-start gap-2 px-3.5 py-2.5">
          <button type="button" onClick={() => onPick(x.itemId)} className="min-w-0 flex-1 text-left outline-none focus-visible:underline">
            <span className="block truncate text-sm font-medium text-fg">{x.receiver ?? x.number}</span>
            <span className="block truncate text-xs text-muted">{[x.number, x.truck ?? 'No vehicle yet'].join(' · ')}</span>
            <span className="block text-xs text-fg" title={x.rough ? 'A rough guess from the distance, without the traffic' : undefined}>{line(x)}{x.rough && <span className="text-muted"> (rough guess)</span>}</span>
          </button>
          <span className="flex flex-col items-end gap-1.5">
            <Badge tone={VERDICT[x.verdict][1]}>{VERDICT[x.verdict][0]}</Badge>
            {onWrite && ['late', 'will_be_late'].includes(x.verdict) && <Button size="sm" variant="ghost" aria-label={`Tell the customer of ${x.number}`} icon={<MessageCircle className="h-3.5 w-3.5" />} onClick={() => onWrite({ shipmentId: x.id, to: 'customer', ready: 'late' })} />}
          </span>
        </li>
      ))}
    </ul>
  );
}
