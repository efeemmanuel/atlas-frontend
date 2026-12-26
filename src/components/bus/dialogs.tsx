/** The short questions of a trip: tickets sold, one passenger, a payment, and cancelling. */
'use client';
import { Copy, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import type { Driver } from '@/components/fleet/types';
import { whatsapp } from '@/components/shipments/where-it-is';
import { Button, Dialog, FormDialog, Input, Notice, Select, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { exactMoney, isHidden, when } from '@/lib/format';
import { text, useForm, useRecords, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { FullTrip, known, PAID, PaidBy, Passenger, ticketUrl, Trip, way } from './types';

export interface SoldTicket { id: string; number: string; seat: number; name: string; token: string; phone: string | null }

/** Sends somebody their ticket from one's own WhatsApp, or copies its link. */
export function SendTicket({ trip: t, ticket: k }: { trip: Trip; ticket: Pick<SoldTicket, 'seat' | 'name' | 'token' | 'phone'> }) {
  const s = useSession();
  const toast = useToast();
  const words = () => `${s.branding.name}: your ticket from ${way(t)}, ${when(t.departsAt, s.branding.timezone)}, seat ${k.seat}. ${ticketUrl(k.token)}`;
  return (
    <span className="flex shrink-0 gap-2">
      <Button size="sm" variant="secondary" icon={<MessageCircle className="h-4 w-4" />} onClick={() => whatsapp(known(k.phone) ? international(k.phone!) : null, words())}>WhatsApp</Button>
      <Button size="sm" variant="ghost" aria-label={`Copy the link of ${k.name}'s ticket`} icon={<Copy className="h-4 w-4" />} onClick={() => navigator.clipboard.writeText(ticketUrl(k.token)).then(() => toast('Link copied.'), () => toast('The link could not be copied.', 'bad'))}>Copy link</Button>
    </span>
  );
}
/** WhatsApp wants the country in front: a local Nigerian number starts with 0. */
const international = (phone: string) => phone.replace(/\D/g, '').replace(/^0(?=\d{10}$)/, '234');

export function SoldDialog({ trip, tickets, onClose }: { trip: Trip; tickets: SoldTicket[]; onClose: () => void }) {
  return (
    <Dialog open onClose={onClose} width="max-w-lg" title={tickets.length === 1 ? 'The seat is sold' : `${tickets.length} seats are sold`} footer={<Button onClick={onClose}>Done</Button>}>
      <p className="text-sm text-muted">Send each passenger their ticket. It shows the seat, the time and the bus, and later where the trip stands.</p>
      <ul className="divide-y divide-line">
        {tickets.map((k) => (
          <li key={k.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="min-w-0 text-sm"><span className="block font-medium text-fg">{k.name}</span><span className="text-xs text-muted">Seat {k.seat} · {k.number}</span></span>
            <SendTicket trip={trip} ticket={k} />
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

/** The driver's link: made here, sent from one's own WhatsApp. The API shows it only once. */
export function DriverLinkDialog({ trip: t, onClose }: { trip: FullTrip; onClose: () => void }) {
  const s = useSession();
  const { busy, error, run } = useSave();
  const [url, setUrl] = useState('');
  const [said, setSaid] = useState('');
  const phone = useRecords<Driver>('/drivers', [s.can('drivers.view') ? t.driver!.id : null])[t.driver!.id]?.phone;
  const make = () => run(async () => { const { token } = await api<{ token: string }>(`/bus-trips/${t.id}/driver-link`, { method: 'POST' }); setUrl(`${window.location.origin}/bus/${token}`); });
  const words = `${s.branding.name}: your trip from ${way(t)}, ${when(t.departsAt, s.branding.timezone)}. Open this link to see your passengers, and turn on "Share my position" when you leave: ${url}`;
  if (!url)
    return (
      <FormDialog title={`Link for ${t.driver!.name}`} onClose={onClose} onSubmit={make} submitLabel="Create link" busy={busy} error={error}>
        <p className="text-sm text-muted">The driver opens it on a phone, without signing in: who is on the bus, when they leave and arrive, where they are, and an SOS button.</p>
        <p className="text-sm text-muted">A new link closes the one before. So does choosing another driver.</p>
      </FormDialog>
    );
  return (
    <Dialog open onClose={onClose} title="Link ready" footer={<Button variant="secondary" onClick={onClose}>Done</Button>}>
      <Notice tone="warn">It isn&apos;t shown again. Whoever has it can say that the bus left or arrived, so send it only to {t.driver!.name}.</Notice>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1"><Input label="Link" readOnly value={url} onFocus={(e) => e.target.select()} /></div>
        <Button variant="secondary" icon={<Copy className="h-4 w-4" />} onClick={() => navigator.clipboard.writeText(url).then(() => setSaid('Copied.'), () => setSaid('Select the link and copy it.'))}>Copy</Button>
      </div>
      {said && <p role="status" className="text-sm text-fg">{said}</p>}
      <div><Button icon={<MessageCircle className="h-4 w-4" />} onClick={() => whatsapp(known(phone) ? international(phone!) : null, words)}>Send from my WhatsApp</Button></div>
    </Dialog>
  );
}

/** What was done about an SOS or a problem, for whoever looks later. */
export function HandledDialog({ trip: t, problem: p, onClose, onDone }: { trip: FullTrip; problem: FullTrip['problems'][number]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [note, setNote] = useState('');
  const save = () => run(async () => { await api(`/bus-trips/${t.id}/problems/${p.id}/handled`, { method: 'POST', body: { note } }); toast('Noted. It is off the list.'); onDone(); });
  return (
    <FormDialog title={p.title} onClose={onClose} onSubmit={save} submitLabel="Mark as handled" busy={busy} error={error}>
      <Textarea label="What was done?" required minLength={3} maxLength={300} rows={3} autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="Called the driver. Another bus takes the passengers on." />
    </FormDialog>
  );
}

interface Props { trip: FullTrip; passenger: Passenger; onClose: () => void; onDone: (t: FullTrip) => void }

export function PayTicketDialog({ trip: t, passenger: p, onClose, onDone }: Props) {
  const toast = useToast();
  const cur = useSession().branding.currency;
  const { f, bind } = useForm({ paidBy: 'cash' });
  const { busy, error, run } = useSave();
  const save = () => run(async () => { onDone(await api<FullTrip>(`/bus-trips/${t.id}/tickets/${p.id}/pay`, { method: 'POST', body: f })); toast(`${p.name} has paid.`); });
  return (
    <FormDialog title={`${p.name} pays`} onClose={onClose} onSubmit={save} submitLabel="Yes, paid" busy={busy} error={error}>
      <p className="text-sm text-fg">Seat {p.seat}: <span className="font-semibold tabular-nums">{exactMoney(p.fare, cur)}</span></p>
      <Select label="How" {...bind('paidBy')}>{(Object.keys(PAID) as PaidBy[]).map((k) => <option key={k} value={k}>{PAID[k]}</option>)}</Select>
    </FormDialog>
  );
}

export function PassengerDialog({ trip: t, passenger: p, onClose, onDone }: Props) {
  const toast = useToast();
  // A number this person may not see stays as it is unless they write a new one.
  const shown = (v: string | null) => (isHidden(v) ? '' : v ?? '');
  const { f, bind } = useForm({ seat: String(p.seat), name: p.name, phone: shown(p.phone), kinName: p.kinName ?? '', kinPhone: shown(p.kinPhone) });
  const { busy, error, run } = useSave();
  const taken = new Set(t.passengers.filter((x) => x.status !== 'cancelled' && x.id !== p.id).map((x) => x.seat));
  const save = () => run(async () => {
    const body = { seat: Number(f.seat), name: f.name, ...(f.kinName && { kinName: f.kinName }), ...(f.phone && { phone: f.phone }), ...(f.kinPhone && { kinPhone: f.kinPhone }) };
    onDone(await api<FullTrip>(`/bus-trips/${t.id}/tickets/${p.id}`, { method: 'PATCH', body }));
    toast('Saved.');
  });
  return (
    <FormDialog title={`Change ${p.number}`} onClose={onClose} onSubmit={save} submitLabel="Save" busy={busy} error={error}>
      <Input label="Full name" required minLength={2} maxLength={120} {...bind('name')} />
      <Select label="Seat" {...bind('seat')}>{Array.from({ length: t.seats }, (_, i) => i + 1).filter((n) => !taken.has(n)).map((n) => <option key={n} value={n}>Seat {n}</option>)}</Select>
      <Input label="Phone" type="tel" maxLength={20} placeholder={isHidden(p.phone) ? 'Hidden from you' : undefined} {...bind('phone')} />
      <Input label="Next of kin" maxLength={120} {...bind('kinName')} />
      <Input label="Next of kin's phone" type="tel" maxLength={20} placeholder={isHidden(p.kinPhone) ? 'Hidden from you' : undefined} {...bind('kinPhone')} />
    </FormDialog>
  );
}

/** Cancels one ticket, or the whole trip when no passenger is given. */
export function CancelDialog({ trip: t, passenger: p, onClose, onDone }: Omit<Props, 'passenger'> & { passenger?: Passenger }) {
  const toast = useToast();
  const cur = useSession().branding.currency;
  const [reason, setReason] = useState('');
  const { busy, error, run } = useSave();
  const paid = t.passengers.filter((x) => x.paidAt && x.status !== 'cancelled').length;
  const save = () => run(async () => {
    onDone(await api<FullTrip>(p ? `/bus-trips/${t.id}/tickets/${p.id}/cancel` : `/bus-trips/${t.id}/cancel`, { method: 'POST', body: { reason: text(reason) } }));
    toast(p ? (p.paidAt ? `${p.number} is cancelled and paid back.` : `${p.number} is cancelled. The seat is free.`) : `${t.number} is cancelled.`);
  });
  return (
    <FormDialog danger title={p ? (p.paidAt ? `Pay ${p.name} back` : `Cancel ${p.name}'s ticket`) : `Cancel ${t.number}`} onClose={onClose} onSubmit={save} submitLabel={p ? (p.paidAt ? `Paid back ${exactMoney(p.fare, cur)}` : 'Cancel the ticket') : 'Cancel the trip'} busy={busy} error={error}>
      {p ? <p className="text-sm text-muted">{p.paidAt ? 'Give the money back first, then write it down here. The seat is free again, and the owners are told.' : `Seat ${p.seat} is free again.`}</p>
        : <Notice tone="warn">{paid ? `${paid} ${paid === 1 ? 'passenger has' : 'passengers have'} paid. Pay each of them back afterwards, on this page.` : 'Nobody has paid yet.'} Atlas doesn&apos;t call the passengers: please tell them.</Notice>}
      <Textarea label="Why" required minLength={3} maxLength={300} rows={2} placeholder={p ? 'They travel another day' : 'The bus broke down'} value={reason} onChange={(e) => setReason(e.target.value)} />
    </FormDialog>
  );
}
