/** The smaller panels of the command center. Each reads its own data. */
'use client';
import { GripVertical, Phone } from 'lucide-react';
import Link from 'next/link';
import { PointerEvent, ReactNode } from 'react';
import { ABOUT, Alert } from '@/components/notifications/types';
import { Shipment } from '@/components/shipments/types';
import { Badge, Button, EmptyState, Notice, Skeleton } from '@/components/ui';
import { addressLine, ago, day, isHidden, num, todayIn, words } from '@/lib/format';
import { useSession } from '@/lib/session';
import { FleetItem, inTrouble, useLive, withQuery } from './data';

const EVERY = 30;
type Listed<T> = { data: T[]; total: number };

function Rows<T extends { id: string }>({ got, empty, more, children }: { got: { data?: Listed<T>; error: string; loading: boolean }; empty: string; more: { href: string; label: string }; children: (row: T) => ReactNode }) {
  if (got.loading) return <div className="space-y-2 p-3"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>;
  if (!got.data) return <div className="p-3"><Notice>{got.error}</Notice></div>;
  if (!got.data.data.length) return <EmptyState title={empty} />;
  return (
    <ul className="h-full divide-y divide-line overflow-y-auto border-t border-line">
      {got.data.data.map((r) => <li key={r.id}>{children(r)}</li>)}
      {got.data.total > got.data.data.length && <li><Link href={more.href} className="block px-3.5 py-3 text-sm font-medium text-fg hover:underline">{more.label} ({num(got.data.total)})</Link></li>}
    </ul>
  );
}

/** Shipments nobody carries yet: drag one onto a free vehicle, or press Assign. */
export function Waiting({ version, pick, onAssign, held }: { version: number; pick: (x: Shipment) => (e: PointerEvent<HTMLElement>) => void; onAssign?: (x: Shipment) => void; held?: string }) {
  const s = useSession();
  const got = useLive<Listed<Shipment>>(withQuery('/shipments', { status: 'draft', sort: 'delivery', limit: '30', branchId: s.branchId }), EVERY, version);
  return (
    <Rows got={got} empty="Nothing is waiting for a vehicle" more={{ href: '/shipments?status=draft', label: 'See all' }}>
      {(x) => {
        const may = onAssign && s.canAt('shipments.assign', x.branchId);
        return (
          <div onPointerDown={may ? pick(x) : undefined} className={`flex items-center gap-2 py-2.5 pr-3 ${may ? 'cursor-grab select-none pl-1.5 hover:bg-surface-2' : 'pl-3.5'} ${held === x.id ? 'opacity-40' : ''}`}>
            {may && <GripVertical aria-hidden className="h-4 w-4 shrink-0 text-muted max-md:hidden" />}
            <span className="min-w-0 flex-1">
              <Link href={`/shipments/${x.id}`} draggable={false} className="text-sm font-medium text-fg hover:underline">{x.number}</Link>
              <span className="block truncate text-xs text-muted">{[x.receiverName, x.destinationAddress && addressLine(x.destinationAddress)].filter(Boolean).join(' · ') || words(x.sourceType)}</span>
              {x.expectedDeliveryTo && <span className="block text-xs text-muted">Due {day(x.expectedDeliveryTo)}</span>}
            </span>
            {may && <Button size="sm" variant="secondary" onClick={() => onAssign(x)}>Assign</Button>}
          </div>
        );
      }}
    </Rows>
  );
}

export function Late({ version }: { version: number }) {
  const s = useSession();
  const got = useLive<Listed<Shipment>>(withQuery('/shipments', { late: 'true', sort: 'delivery', limit: '30', branchId: s.branchId }), EVERY, version);
  return (
    <Rows got={got} empty="Nothing is late" more={{ href: '/shipments?late=true', label: 'See all' }}>
      {(x) => (
        <Link href={`/shipments/${x.id}`} className="block px-3.5 py-2.5 outline-none hover:bg-surface-2 focus-visible:bg-surface-2">
          <span className="flex items-center justify-between gap-2"><span className="text-sm font-medium text-fg">{x.number}</span><Badge status={x.status}>{words(x.status)}</Badge></span>
          <span className="block truncate text-xs text-muted">{x.receiverName ?? words(x.sourceType)}</span>
          {x.expectedDeliveryTo && <span className="block text-xs text-warn">Was due {day(x.expectedDeliveryTo)}</span>}
        </Link>
      )}
    </Rows>
  );
}

export function Alerts() {
  const s = useSession();
  const got = useLive<Listed<Alert>>('/alerts?status=open&limit=30', EVERY);
  return (
    <Rows got={got} empty="All clear" more={{ href: '/notifications', label: 'See all' }}>
      {(a) => {
        const about = ABOUT[a.entityType];
        const open = about && s.moduleOn(about.module) && s.can(about.permission) ? about.href(a.entityId) : '/notifications';
        return (
          <Link href={open} className="block px-3.5 py-2.5 outline-none hover:bg-surface-2 focus-visible:bg-surface-2">
            <span className="flex items-center gap-2"><span className={`h-1.5 w-1.5 shrink-0 rounded-full ${a.severity === 'critical' ? 'bg-bad' : a.severity === 'warning' ? 'bg-warn' : 'bg-info'}`} /><span className="truncate text-sm font-medium text-fg">{a.title}</span></span>
            <span className="line-clamp-2 text-xs text-muted">{a.message}</span>
            <span className="text-xs text-muted">{ago(a.openedAt)}</span>
          </Link>
        );
      }}
    </Rows>
  );
}

export function Drivers() {
  const s = useSession();
  const got = useLive<Listed<{ id: string; fullName: string; phone: string; availability: string }>>(withQuery('/drivers', { status: 'active', limit: '50', branchId: s.branchId }), EVERY);
  return (
    <Rows got={got} empty="No drivers yet" more={{ href: '/drivers', label: 'See all' }}>
      {(d) => (
        <div className="flex items-center gap-2 px-3.5 py-2.5">
          <Link href={`/drivers/${d.id}`} className="min-w-0 flex-1 truncate text-sm font-medium text-fg hover:underline">{d.fullName}</Link>
          <Badge status={d.availability}>{words(d.availability)}</Badge>
          {!isHidden(d.phone) && <a href={`tel:${d.phone}`} aria-label={`Call ${d.fullName}`} title={d.phone} className="rounded-ctl p-1.5 text-muted hover:bg-surface-2 hover:text-fg"><Phone className="h-4 w-4" /></a>}
        </div>
      )}
    </Rows>
  );
}

interface Figure { label: string; value: number | undefined; tone?: 'warn' | 'bad' }
/** Today in a few numbers, each only for people who may see it. */
export function useFigures(items: FleetItem[] | undefined, version: number): Figure[] {
  const s = useSession();
  const seesShipments = s.moduleOn('shipments') && s.can('shipments.view');
  const counts = useLive<{ byStatus: Record<string, number>; late: number }>(seesShipments ? withQuery('/shipments/summary', { branchId: s.branchId }) : null, EVERY, version).data;
  const today = todayIn(s.branding.timezone);
  const all = useLive<{ shipments?: { deliveredInPeriod: number }} >(s.moduleOn('reports') && s.can('dashboard.view') ? withQuery('/dashboard', { from: today, to: today, branchId: s.branchId }) : null, 60, version).data;
  const of = (f: (i: FleetItem) => boolean) => items?.filter(f).length;
  const trouble = of(inTrouble);
  return [
    { label: 'On the road', value: of((i) => !['loading', 'free', 'off'].includes(i.state)) },
    { label: 'Need attention', value: trouble, tone: trouble ? 'warn' : undefined },
    ...(seesShipments ? [{ label: 'Late', value: counts?.late, tone: counts?.late ? ('bad' as const) : undefined }, { label: 'Waiting', value: counts && (counts.byStatus.draft ?? 0) }] : []),
    ...(all?.shipments ? [{ label: 'Delivered today', value: all.shipments.deliveredInPeriod }] : []),
    { label: 'Free vehicles', value: of((i) => i.state === 'free') },
  ];
}

export function Numbers({ figures, big }: { figures: Figure[]; big?: boolean }) {
  return (
    <dl className={`grid h-full overflow-y-auto [align-content:safe_center] ${big ? 'auto-cols-fr grid-flow-col gap-8' : 'grid-cols-[repeat(auto-fit,minmax(74px,1fr))] gap-x-3 gap-y-3 px-4 pb-3'}`}>
      {figures.map((f) => (
        <div key={f.label} className="flex flex-col-reverse">
          <dt className={`truncate text-muted ${big ? 'text-base' : 'text-xs'}`}>{f.label}</dt>
          <dd className={`font-semibold leading-tight tracking-tight tabular-nums ${big ? 'text-5xl' : 'text-2xl'} ${f.tone === 'bad' ? 'text-bad' : f.tone === 'warn' ? 'text-warn' : 'text-fg'}`}>{f.value == null ? '—' : num(f.value)}</dd>
        </div>
      ))}
    </dl>
  );
}
