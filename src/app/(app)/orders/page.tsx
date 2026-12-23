/** Orders: list with search and filters. A row opens the order; drafts can be edited, confirmed or cancelled there. */
'use client';
import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { OrderDetail } from '@/components/orders/order-detail';
import { OrderForm } from '@/components/orders/order-form';
import { FullOrder, Named, Order, period, STATUSES } from '@/components/orders/types';
import { Model } from '@/components/three/lazy';
import { Badge, Button, DataTable, EmptyState, Input, Notice, PageHeader, Pager, Panel, Tabs } from '@/components/ui';
import { day, exactMoney, words } from '@/lib/format';
import { useDebounced, useList, useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';

type Open = { mode: 'new' } | { mode: 'view'; id: string } | { mode: 'edit'; order: FullOrder; products: Record<string, Named | null>; locations: Record<string, Named | null> };

export default function OrdersPage() {
  const s = useSession();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [open, setOpen] = useState<Open | null>(null);
  const list = useList<Order>('/orders', { q: useDebounced(q).trim(), status, from, to, branchId: s.branchId });
  const canSeeCustomers = s.can('partners.view');
  const customers = useRecords<Named>('/partners', canSeeCustomers ? (list.rows ?? []).map((o) => o.customerPartnerId) : []);

  const branch = s.branches.find((b) => b.id === s.branchId);
  // Writing an order means picking a branch, customer, products and (with Inventory on) a warehouse.
  const canWrite = s.can('orders.create') && canSeeCustomers && s.can('products.view') && (!s.moduleOn('inventory') || s.can('locations.view'));
  const canAdd = canWrite && s.branches.some((b) => b.status === 'active');
  const show = (id: string) => {
    setOpen({ mode: 'view', id });
    list.reload();
  };

  return (
    <div>
      <PageHeader title="Orders" subtitle={branch ? `Customer orders for ${branch.name}` : 'Customer orders, newest first'} actions={canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen({ mode: 'new' })}>New order</Button>} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}

      <Panel pad={false}>
        <div className="px-4 pt-2"><Tabs value={status} onChange={setStatus} items={[{ value: '', label: 'All' }, ...STATUSES.map((k) => ({ value: k as string, label: words(k) }))]} /></div>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="min-w-56 flex-1"><Input type="search" aria-label="Search orders" placeholder="Search order number or customer reference" maxLength={100} icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="flex items-center gap-2 text-sm text-muted">
            <Input type="date" aria-label="Order date from" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
            to
            <Input type="date" aria-label="Order date to" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(o) => o.id}
          onRowClick={(o) => setOpen({ mode: 'view', id: o.id })}
          columns={[
            { key: 'number', header: 'Order', cell: (o) => <><span className="font-medium">{o.number}</span>{o.customerReference && <span className="block text-xs text-muted">{o.customerReference}</span>}</> },
            ...(canSeeCustomers ? [{ key: 'customer', header: 'Customer', cell: (o: Order) => (o.customerPartnerId in customers ? (customers[o.customerPartnerId]?.name ?? '—') : '…') }] : []),
            ...(s.branches.length > 1 ? [{ key: 'branch', header: 'Branch', cell: (o: Order) => s.branches.find((b) => b.id === o.branchId)?.name ?? '—' }] : []),
            { key: 'date', header: 'Order date', className: 'whitespace-nowrap', cell: (o) => day(o.orderDate) },
            { key: 'expected', header: 'Expected delivery', className: 'whitespace-nowrap', cell: (o) => period(o) },
            { key: 'total', header: 'Total', align: 'right', cell: (o) => exactMoney(o.total, o.currency) },
            { key: 'status', header: 'Status', cell: (o) => <Badge status={o.status}>{words(o.status)}</Badge> },
          ]}
          empty={
            q || status || from || to ? (
              <EmptyState title="No orders match">Try another search or clear the filters.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="truck" show3d={s.branding.show3d} motion={s.motion} size={120} />} title={branch ? `No orders for ${branch.name}` : 'No orders yet'}>{canAdd ? 'Create an order to get your first delivery moving.' : 'Orders appear here once someone creates them.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>

      {open?.mode === 'view' && <OrderDetail key={open.id} id={open.id} canWrite={canWrite} onClose={() => setOpen(null)} onChanged={list.reload} onEdit={(order, products, locations) => setOpen({ mode: 'edit', order, products, locations })} />}
      {open?.mode === 'new' && <OrderForm onClose={() => setOpen(null)} onSaved={show} />}
      {open?.mode === 'edit' && <OrderForm {...open} onClose={() => setOpen({ mode: 'view', id: open.order.id })} onSaved={show} />}
    </div>
  );
}
