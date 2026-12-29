/** Write to the client (WhatsApp, email or SMS) or to colleagues (behind their bell), starting from a ready message. */
'use client';
import { statusWords } from '@/components/shipments/types';
import { X } from 'lucide-react';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Checkbox, ChoiceChips, FormDialog, Notice, SearchSelect, Segmented, Select, Skeleton, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useSave } from '@/lib/records';
import { withQuery } from './data';
import type { Writing } from './road';

type Channel = 'whatsapp' | 'email' | 'sms';
const NAMES: Record<Channel, string> = { whatsapp: 'WhatsApp', email: 'Email', sms: 'SMS' };
interface Compose {
  customer?: { id: string | null; name: string; refused: boolean } | null;
  preferred?: Channel | null;
  /** `why`: the reason this way can't be used. */
  ways?: { channel: Channel; sentTo: string | null; why: string | null }[];
  deliveries?: { id: string; number: string; status: string }[];
  ready: { id: string; name: string; text: string }[];
  trip: { number: string; vehicle: string | null } | null;
}
interface Person { id: string; label: string }

export function MessageDialog({ start, onClose, onSent }: { start: Writing; onClose: () => void; onSent?: () => void }) {
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const { clients } = useSession().branding.switches;
  const [to, setTo] = useState(clients ? (start.to ?? 'customer') : 'team');
  const [customer, setCustomer] = useState<Person | null>(null);
  const [shipmentId, setShipmentId] = useState(start.shipmentId ?? '');
  const [people, setPeople] = useState<Person[]>([]);
  const [email, setEmail] = useState(false);
  const [chosen, setChosen] = useState<Channel>();
  const [ready, setReady] = useState(start.ready ?? '');
  const [typed, setTyped] = useState<string>();

  const { data: c, error: loadError } = useGet<Compose>(to === 'team' || shipmentId || customer ? withQuery('/messages/compose', { to, shipmentId, customerId: to === 'customer' ? (customer?.id ?? '') : '' }) : null);
  const text = typed ?? c?.ready.find((r) => r.id === ready)?.text ?? '';
  const open = c?.ways?.filter((w) => !w.why) ?? [];
  const channel = open.find((w) => w.channel === (chosen ?? c?.preferred))?.channel ?? open[0]?.channel;
  const way = c?.ways?.find((w) => w.channel === channel);
  const refused = to === 'customer' && c?.customer?.refused;
  const change = (f: () => void) => { setError(''); f(); };

  const send = () =>
    run(async () => {
      const about = shipmentId ? { shipmentId } : {};
      const r = await api<{ names: string[] }>('/messages', { method: 'POST', body: to === 'team' ? { to, ...about, userIds: people.map((p) => p.id), email, text } : { to, ...about, ...(customer && { customerId: customer.id }), channel, text } });
      toast(`Sent to ${r.names.length > 2 ? `${r.names.length} people` : r.names.join(' and ')}.`);
      onSent?.();
      onClose();
    });
  const check = () => {
    if (to === 'team' && !people.length) return setError('Choose who should get it.');
    if (to === 'customer' && !c?.customer) return setError(shipmentId ? 'This delivery has no client. Add the client to the delivery first.' : 'Choose the client.');
    if (to === 'customer' && !channel) return setError('There is no way to reach this person yet. Add a phone number or email, or connect a service under Integrations.');
    void send();
  };

  return (
    <FormDialog title={c?.trip ? `${to === 'customer' ? 'Message the client' : 'Message a team member'} about ${c.trip.vehicle ?? c.trip.number}` : to === 'customer' ? 'Message the client' : 'Message a team member'} onClose={onClose} onSubmit={check} submitLabel="Send" busy={busy} error={error}>
      <Segmented label="Who gets it" value={to} onChange={(v) => change(() => { setTo(v); setReady(''); setTyped(undefined); })} items={[...(clients ? [{ value: 'customer' as const, label: 'Client' }] : []), { value: 'team', label: 'Team member' }]} />
      {loadError && <Notice>{loadError}</Notice>}
      {to === 'customer' ? (
        <>
          {start.shipmentId && c?.customer && !customer ? (
            <p className="text-sm text-muted">To <span className="font-medium text-fg">{c.customer.name}</span>{c.trip && <>, delivery {c.trip.number}</>}</p>
          ) : !start.shipmentId && (
            <SearchSelect label="Client" required placeholder="Search name or phone" value={customer} onChange={(o) => change(() => { setCustomer(o); setShipmentId(''); setChosen(undefined); setTyped(undefined); })} url={(q) => `/messages/customers?q=${q}`} toOption={(r: { id: string; name: string; refused: boolean }) => ({ id: r.id, label: r.name, note: r.refused ? 'No messages, please' : undefined })} />
          )}
          {!start.shipmentId && !!c?.deliveries?.length && (
            <Select label="About a delivery" value={shipmentId} onChange={(e) => { setShipmentId(e.target.value); setTyped(undefined); }} help="They also get the link to follow it.">
              <option value="">No, something else</option>
              {c.deliveries.map((d) => <option key={d.id} value={d.id}>{d.number}, {statusWords(d.status).toLowerCase()}</option>)}
            </Select>
          )}
          {refused && <Notice tone="warn">{c.customer!.name} chose not to get messages. Call them instead.</Notice>}
          {c?.ways && !refused && (
            <Select label="Send by" value={channel ?? ''} onChange={(e) => setChosen(e.target.value as Channel)} help={way?.sentTo ? `Goes to ${way.sentTo}` : undefined}>
              {!channel && <option value="">No way to reach them yet</option>}
              {c.ways.map((w) => <option key={w.channel} value={w.channel} disabled={!!w.why}>{NAMES[w.channel]}{w.why ? ` (${w.why.toLowerCase()})` : ''}</option>)}
            </Select>
          )}
        </>
      ) : (
        <>
          <SearchSelect label="Team member" placeholder="Search your people" value={null} onChange={(o) => change(() => { if (o && !people.some((p) => p.id === o.id)) setPeople([...people, o]); })} url={(q) => `/messages/people?q=${q}`} toOption={(r: { id: string; name: string }) => ({ id: r.id, label: r.name })} help="It waits behind their bell. You can add more than one." />
          {people.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {people.map((p) => <li key={p.id} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 py-1 pl-3 pr-1 text-sm text-fg">{p.label}<button type="button" aria-label={`Leave out ${p.label}`} onClick={() => setPeople(people.filter((x) => x.id !== p.id))} className="rounded-full p-1 text-muted hover:text-fg"><X className="h-3.5 w-3.5" /></button></li>)}
            </ul>
          )}
        </>
      )}
      {(to === 'team' || shipmentId || customer) && !c && !loadError && <Skeleton className="h-24 w-full" />}
      {c && !refused && (
        <>
          {c.ready.length > 0 && <div className="space-y-1.5"><p className="text-sm font-medium text-fg">Ready messages</p><ChoiceChips label="Ready messages" value={typed === undefined ? ready : ''} onChange={(id) => { setReady(id); setTyped(undefined); }} items={c.ready.map((r) => ({ value: r.id, label: r.name }))} /></div>}
          <Textarea label="Message" required minLength={3} maxLength={500} rows={4} value={text} onChange={(e) => setTyped(e.target.value)} help={to === 'customer' && shipmentId ? 'The link to follow the delivery is added by itself.' : undefined} />
          {to === 'team' && <Checkbox label="Also send it to their email" checked={email} onChange={(e) => setEmail(e.target.checked)} />}
        </>
      )}
    </FormDialog>
  );
}
