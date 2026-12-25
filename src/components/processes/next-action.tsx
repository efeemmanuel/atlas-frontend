/** The button that does a step's real work: it opens the right form filled in, or the record that is already there. */
'use client';
import { useRouter } from 'next/navigation';
import { useCanWriteOrders } from '@/components/orders/access';
import { useCanRecordProduction } from '@/components/production/types';
import { useCanWriteReceipts } from '@/components/stock/pickers';
import { useCanWriteTransfers } from '@/components/transfers/types';
import { Button } from '@/components/ui';
import { useSession } from '@/lib/session';
import { Plan, PlanStep, RECORDS, RecordType } from './types';

const WAITING = ['draft', 'assigned', 'ready'];

export function useNextAction(plan: Plan | undefined) {
  const s = useSession();
  const may = { production: useCanRecordProduction() && s.moduleOn('production'), orders: useCanWriteOrders() && s.moduleOn('orders'), receipts: useCanWriteReceipts() && s.moduleOn('stock_records'), transfers: useCanWriteTransfers() && s.moduleOn('transfers') };
  return (x: PlanStep): { label: string; href: string } | null => {
    if (plan?.status !== 'running' || x.status !== 'active') return null;
    const joins = s.canAt('processes.update', plan.branchId);
    // More orders can come while goods are going out.
    if (x.goods === 'out' && may.orders && joins) return { label: 'Add an order', href: `/orders/new?plan=${plan.id}` };
    if (!x.doneWhen) return null;
    const make = (ok: boolean, label: string, path: string) => (ok && joins ? { label, href: `${path}/new?plan=${plan.id}` } : null);
    const open = (type: RecordType) => {
      const l = plan.links.findLast((k) => k.recordType === type);
      return l && s.moduleOn(RECORDS[type].module) && s.can(RECORDS[type].permission) ? { label: `Open ${l.label}`, href: RECORDS[type].href(l.recordId) } : null;
    };
    const has = (type: RecordType) => plan.links.some((l) => l.recordType === type);
    const waiting = plan.shipments.filter((k) => WAITING.includes(k.status));
    switch (x.doneWhen) {
      case 'goods_made': return make(may.production, 'Record production', '/production');
      case 'order_confirmed': return has('order') ? open('order') : make(may.orders, 'Make the order', '/orders');
      case 'goods_received': return has('goods_receipt') && !plan.goods.some((g) => (g.planned ?? 0) > (g.received ?? 0)) ? open('goods_receipt') : make(may.receipts, 'Receive the goods', '/goods-receipts');
      case 'transfer_sent':
      case 'transfer_received': return has('transfer') ? open('transfer') : make(may.transfers, 'Make the transfer', '/transfers');
      case 'driver_assigned':
      case 'goods_left': {
        if (waiting.some((k) => k.status === 'draft') && s.moduleOn('routes') && s.can('shipments.assign')) return { label: 'Plan the route', href: `/routes/new?shipments=${waiting.map((k) => k.id).join(',')}` };
        if (waiting.length) return { label: `Open ${waiting[0].number}`, href: `/shipments/${waiting[0].id}` };
        return has('order') ? open('order') : has('transfer') ? open('transfer') : make(may.orders, 'Make the order', '/orders');
      }
      case 'goods_delivered': {
        const out = plan.shipments.find((k) => !['delivered', 'cancelled', 'returned'].includes(k.status));
        return out ? { label: `Open ${out.number}`, href: `/shipments/${out.id}` } : open('order');
      }
    }
  };
}

export function NextAction({ label, href, secondary }: { label: string; href: string; secondary?: boolean }) {
  const router = useRouter();
  return <Button size="sm" variant={secondary ? 'secondary' : undefined} onClick={() => router.push(href)}>{label}</Button>;
}
