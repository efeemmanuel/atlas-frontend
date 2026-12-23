/** Shipments: goods on their way out. A row opens the shipment, where it is assigned, sent out and delivered. */
'use client';
import { Plus } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { period } from '@/components/orders/types';
import { ShipmentDetail } from '@/components/shipments/shipment-detail';
import { ShipmentForm } from '@/components/shipments/shipment-form';
import { FullShipment, isLate, Shipment, STATUSES } from '@/components/shipments/types';
import { Model } from '@/components/three/lazy';
import { Badge, Button, DataTable, EmptyState, Input, Notice, Option, PageHeader, Pager, Panel, SearchSelect, Tabs } from '@/components/ui';
import { addressLine, words } from '@/lib/format';
import { useList, useRecords } from '@/lib/records';
import { useSession } from '@/lib/session';

type Open = { mode: 'new'; orderId?: string } | { mode: 'view'; id: string } | { mode: 'edit'; shipment: FullShipment };

export default function ShipmentsPage() {
  const s = useSession();
  // The dashboard links here with dates; an order links here with ?order= to ship it.
  const params = useSearchParams();
  const canCreate = s.can('shipments.manage') && s.moduleOn('orders') && s.can('orders.view');
  const [tab, setTab] = useState('');
  const [from, setFrom] = useState(params.get('from') ?? '');
  const [to, setTo] = useState(params.get('to') ?? '');
  const [driver, setDriver] = useState<Option | null>(null);
  const [open, setOpen] = useState<Open | null>(params.get('order') && canCreate ? { mode: 'new', orderId: params.get('order')! } : null);
  const list = useList<Shipment>('/shipments', { status: tab === 'late' ? '' : tab, late: tab === 'late' ? 'true' : '', from, to, driverId: driver?.id ?? '', branchId: s.branchId });

  const seesDrivers = s.can('drivers.view');
  const rows = list.rows ?? [];
  const orders = useRecords<{ id: string; number: string }>('/orders', s.moduleOn('orders') && s.can('orders.view') ? rows.map((x) => x.orderId) : []);
  const drivers = useRecords<{ id: string; fullName: string }>('/drivers', seesDrivers ? rows.map((x) => x.driverId) : []);
  const locations = useRecords<{ id: string; name: string }>('/locations', s.moduleOn('locations') && s.can('locations.view') ? rows.map((x) => x.destinationLocationId) : []);
  const branch = s.branches.find((b) => b.id === s.branchId);
  const close = () => {
    setOpen(null);
    if (params.get('order')) window.history.replaceState(null, '', '/shipments'); // so a refresh doesn't open the form again
  };
  const show = (id: string) => {
    close();
    setOpen({ mode: 'view', id });
    list.reload();
  };

  return (
    <div>
      <PageHeader title="Shipments" subtitle={branch ? `Goods leaving ${branch.name}` : 'Goods on their way out, newest first'} actions={canCreate && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen({ mode: 'new' })}>New shipment</Button>} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <div className="px-4 pt-2"><Tabs value={tab} onChange={setTab} items={[{ value: '', label: 'All' }, { value: 'late', label: 'Late' }, ...STATUSES.map((k) => ({ value: k as string, label: words(k) }))]} /></div>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          {seesDrivers && <div className="min-w-52 max-w-sm flex-1"><SearchSelect label="Driver" hideLabel none="All drivers" placeholder="All drivers" value={driver} onChange={setDriver} url={(q) => `/drivers?limit=20&q=${q}`} toOption={(d) => ({ id: d.id, label: d.fullName, note: d.code })} /></div>}
          <div className="flex items-center gap-2 text-sm text-muted">
            <Input type="date" aria-label="Created from" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
            to
            <Input type="date" aria-label="Created to" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(x) => x.id}
          onRowClick={(x) => setOpen({ mode: 'view', id: x.id })}
          columns={[
            { key: 'number', header: 'Shipment', cell: (x) => <><span className="font-medium">{x.number}</span><span className="block text-xs text-muted">{x.orderId ? (orders[x.orderId]?.number ?? 'Order') : 'Transfer'}</span></> },
            { key: 'to', header: 'Going to', cell: (x) => <>{x.receiverName ?? '—'}<span className="block text-xs text-muted">{x.destinationAddress ? addressLine(x.destinationAddress) : x.destinationLocationId && locations[x.destinationLocationId]?.name}</span></> },
            { key: 'by', header: 'Carried by', cell: (x) => x.providerName ?? (x.driverId && drivers[x.driverId]?.fullName) ?? '—' },
            { key: 'expected', header: 'Expected delivery', className: 'whitespace-nowrap', cell: (x) => period(x) },
            { key: 'status', header: 'Status', cell: (x) => <span className="flex flex-wrap gap-1.5"><Badge status={x.status}>{words(x.status)}</Badge>{(isLate(x) || x.onTime === false) && <Badge status="late">Late</Badge>}</span> },
          ]}
          empty={
            tab || from || to || driver ? (
              <EmptyState title={tab === 'late' ? 'Nothing is late' : 'No shipments match'}>{tab === 'late' ? 'Open shipments past their delivery date show here.' : 'Try other filters.'}</EmptyState>
            ) : (
              <EmptyState art={<Model kind="truck" show3d={s.branding.show3d} motion={s.motion} size={120} />} title={branch ? `No shipments from ${branch.name}` : 'No shipments yet'}>{canCreate ? 'Create one from a confirmed order to get it on the road.' : 'Shipments appear here once someone creates them.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
      {open?.mode === 'view' && <ShipmentDetail key={open.id} id={open.id} onClose={close} onChanged={list.reload} onEdit={(shipment) => setOpen({ mode: 'edit', shipment })} />}
      {open?.mode === 'new' && <ShipmentForm orderId={open.orderId} onClose={close} onSaved={show} />}
      {open?.mode === 'edit' && <ShipmentForm shipment={open.shipment} onClose={() => setOpen({ mode: 'view', id: open.shipment.id })} onSaved={show} />}
    </div>
  );
}
