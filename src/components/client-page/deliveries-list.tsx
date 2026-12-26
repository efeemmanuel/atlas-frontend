/** A client's deliveries on their own page: today with codes and a button to pass each one on, or a day before. */
'use client';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui';
import { clock, day } from '@/lib/format';
import { ShareWithCustomer } from './share-with-customer';
import type { ClientDelivery } from './types';

export const DONE = ['delivered', 'returned'];
const SAYS: Record<string, string> = { draft: 'Accepted', assigned: 'Accepted', ready: 'Accepted', dispatched: 'On the way', in_transit: 'On the way', delivered: 'Delivered', delivery_failed: "Couldn't deliver", returned: 'Brought back' };

export function DeliveriesList({ share, token, rows, zone, today }: { /** They may pass one on. */ share?: boolean; token: string; rows: ClientDelivery[]; zone: string; today: string }) {
  return (
    <ul className="divide-y divide-line">
      {rows.map((d) => {
        const at = d.deliveredAt ? `at ${clock(d.deliveredAt, zone)}${d.how ? `, ${d.how}` : ''}` : d.arrivesAt ? `expected about ${clock(d.arrivesAt, zone)}` : d.status === 'delivery_failed' && d.endedAt ? `at ${clock(d.endedAt, zone)}` : !DONE.includes(d.status) && d.dueBy && `for ${d.dueBy === today ? 'today' : day(d.dueBy)}`;
        return (
          <li key={d.id} className="py-3 first:pt-0 last:pb-0">
            <Link href={`/s/${token}/${d.id}`} className="flex items-start justify-between gap-3 rounded-ctl text-sm outline-none hover:bg-surface-2 focus-visible:bg-surface-2">
              <span className="min-w-0">
                <span className="block font-medium text-fg">{d.receiver ?? d.number}</span>
                <span className="block truncate text-muted">{d.place}</span>
                <span className="block text-xs text-muted">{[d.number, d.rider && `with ${d.rider}`, at].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2"><Badge status={d.status}>{SAYS[d.status] ?? d.status}</Badge><ChevronRight aria-hidden className="h-4 w-4 text-muted" /></span>
            </Link>
            {!DONE.includes(d.status) && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                {d.code ? <p className="text-sm text-muted">Code <span className="ml-1 font-mono text-base font-semibold tracking-widest text-fg">{d.code}</span></p> : <span />}
                {share && <ShareWithCustomer token={token} id={d.id} name={d.receiver} size="sm" />}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
