/** Records linked to the one on the page, five at a time: a client's or a rider's deliveries. */
'use client';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { ReactNode } from 'react';
import { Badge, Notice, Pager, Panel, Skeleton } from '@/components/ui';
import { statusWords, isLate, Shipment } from '@/components/shipments/types';
import { addressLine, day, when } from '@/lib/format';
import { useList } from '@/lib/records';
import { useSession } from '@/lib/session';

interface Row {
  href: string;
  title: string;
  note?: ReactNode;
  badge?: ReactNode;
  value?: string;
}

export function RelatedList<T extends { id: string }>({ title, action, path, filters, empty, row }: { title: string; action?: ReactNode; path: string; filters: Record<string, string>; empty: string; row: (r: T) => Row }) {
  const list = useList<T>(path, filters, 5);
  return (
    <Panel title={title} pad={false} action={action || (list.total > 0 && <span className="text-xs text-muted">{list.total} in total</span>)}>
      {list.error && <div className="px-5 pb-5"><Notice>{list.error}</Notice></div>}
      {list.loading && <div className="space-y-3 px-5 pb-5"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>}
      {list.rows?.length === 0 && <p className="px-5 pb-5 text-sm text-muted">{empty}</p>}
      {!!list.rows?.length && (
        <ul className="divide-y divide-line border-t border-line text-sm">
          {list.rows.map((r) => {
            const x = row(r);
            return (
              <li key={r.id}>
                <Link href={x.href} className="flex items-center gap-3 px-5 py-3 outline-none transition last:rounded-b-panel hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-fg">{x.title}</span>
                    {x.note && <span className="block text-xs text-muted">{x.note}</span>}
                  </span>
                  {x.badge}
                  {x.value && <span className="hidden shrink-0 tabular-nums text-fg sm:block">{x.value}</span>}
                  <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
    </Panel>
  );
}

/** Deliveries of one client or one rider. Shows nothing to people who can't see deliveries. */
export function RelatedShipments({ title = 'Deliveries', filters, empty = 'No deliveries yet.' }: { title?: string; filters: { customerId: string } | { driverId: string }; empty?: string }) {
  const s = useSession();
  if (!s.can('shipments.view')) return null;
  return (
    <RelatedList<Shipment>
      title={title}
      path="/shipments"
      filters={filters}
      empty={empty}
      row={(x) => ({
        href: `/shipments/${x.id}`,
        title: x.receiverName ?? x.number,
        note: [x.receiverName && x.number, x.destinationAddress && addressLine(x.destinationAddress), x.deliveredAt ? `Delivered ${when(x.deliveredAt, s.branding.timezone)}` : x.expectedDeliveryTo && `Due ${day(x.expectedDeliveryTo)}`].filter(Boolean).join(' · '),
        badge: <span className="flex flex-wrap justify-end gap-1">{(isLate(x) || x.onTime === false) && <Badge status="late">Late</Badge>}<Badge status={x.status}>{statusWords(x.status)}</Badge></span>,
      })}
    />
  );
}
