/** The passenger list on paper: one stays at the terminal, one goes with the driver. Printing the page prints only this. */
'use client';
import { Printer } from 'lucide-react';
import { useGet } from '@/components/platform/types';
import { Button, RecordPage } from '@/components/ui';
import { when } from '@/lib/format';
import { useSession } from '@/lib/session';
import { FullTrip, way } from './types';

export function PassengerList({ id }: { id: string }) {
  const s = useSession();
  const { data: t, error } = useGet<FullTrip>(`/bus-trips/${id}`);
  const left = !!t && ['departed', 'arrived'].includes(t.status);
  // Once it left, only who is really on the bus.
  const people = t?.passengers.filter((p) => (left ? p.status === 'boarded' : p.status !== 'cancelled')) ?? [];
  const facts: [string, string][] = t ? [['From', `${t.from.name}, ${t.from.city}`], ['To', `${t.to.name}, ${t.to.city}`], [left ? 'Left' : 'Leaves', when(t.departedAt ?? t.departsAt, s.branding.timezone)], ['Bus', t.vehicle?.registration ?? 'Not chosen yet'], ['Driver', t.driver?.name ?? 'Not chosen yet'], ['Passengers', `${people.length} of ${t.seats} seats`]] : [];
  return (
    <RecordPage back={{ href: `/trips/${id}`, label: t?.number ?? 'Trip' }} title="Passenger list" subtitle={t && way(t)} error={error} loading={!t} actions={t && <Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print or save as PDF</Button>}>
      {t && (
        <article aria-label={`Passenger list ${t.number}`} className="paper panel overflow-hidden p-6 sm:p-9">
          <header className="flex flex-wrap items-start justify-between gap-6">
            <p className="text-lg font-semibold tracking-tight text-fg">{s.branding.name}</p>
            <div className="sm:text-right"><p className="text-xs font-medium uppercase tracking-wider text-muted">Passenger list</p><p className="mt-1 text-lg font-semibold tabular-nums text-fg">{t.number}</p></div>
          </header>
          <dl className="mt-6 grid grid-cols-2 gap-5 border-y border-line py-5 text-sm sm:grid-cols-3">{facts.map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="mt-1 font-medium text-fg">{v}</dd></div>)}</dl>
          <div className="overflow-x-auto">
            <table className="mt-5 w-full text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-muted">{['Seat', 'Name', 'Phone', 'Next of kin', 'Their phone', 'Ticket'].map((h) => <th key={h} className="py-2 pr-4 font-medium">{h}</th>)}</tr></thead>
              <tbody>{people.map((p) => <tr key={p.id} className="border-b border-line/60 text-fg"><td className="py-2.5 pr-4 font-semibold tabular-nums">{p.seat}</td><td className="py-2.5 pr-4">{p.name}</td><td className="whitespace-nowrap py-2.5 pr-4">{p.phone}</td><td className="py-2.5 pr-4">{p.kinName}</td><td className="whitespace-nowrap py-2.5 pr-4">{p.kinPhone}</td><td className="whitespace-nowrap py-2.5 tabular-nums text-muted">{p.number}</td></tr>)}</tbody>
            </table>
          </div>
          {!people.length && <p className="mt-5 text-sm text-muted">Nobody yet.</p>}
          <div className="mt-12 grid gap-8 text-xs text-muted sm:grid-cols-2">{['Terminal', 'Driver'].map((k) => <div key={k} className="border-t border-line pt-2">{k}: name, date and signature</div>)}</div>
        </article>
      )}
    </RecordPage>
  );
}
