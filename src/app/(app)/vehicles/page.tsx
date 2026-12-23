/** Vehicles: the list, and what is due soon (services and documents). A row opens the vehicle. */
'use client';
import { CalendarClock, Plus, Search, Truck } from 'lucide-react';
import { useState } from 'react';
import { DueTab } from '@/components/fleet/due';
import { makeAndModel, Vehicle, VEHICLE_TYPES, vehicleState } from '@/components/fleet/types';
import { VehicleDrawer } from '@/components/fleet/vehicle-drawer';
import { VehicleForm } from '@/components/fleet/vehicle-form';
import { Model } from '@/components/three/lazy';
import { Badge, Button, DataTable, EmptyState, Input, Notice, PageHeader, Pager, Panel, Select, Tabs } from '@/components/ui';
import { num, words } from '@/lib/format';
import { useDebounced, useList } from '@/lib/records';
import { useSession } from '@/lib/session';

export default function VehiclesPage() {
  const s = useSession();
  const [tab, setTab] = useState<'all' | 'due'>('all');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [state, setState] = useState('');
  const [open, setOpen] = useState<{ id: string } | { edit: Vehicle | null } | null>(null);
  const [version, setVersion] = useState(0);
  // "In maintenance" and "Retired" are statuses; the others only mean something for active vehicles.
  const isStatus = state === 'in_maintenance' || state === 'retired';
  const list = useList<Vehicle>('/vehicles', { q: useDebounced(q).trim(), type, status: isStatus ? state : state && 'active', availability: isStatus ? '' : state, branchId: s.branchId });

  const branch = s.branches.find((b) => b.id === s.branchId);
  const canAdd = s.can('vehicles.manage') && s.branches.some((b) => b.status === 'active');
  const changed = () => {
    list.reload();
    setVersion((v) => v + 1);
  };

  return (
    <div>
      <PageHeader title="Vehicles" subtitle={branch ? `Vehicles of ${branch.name}` : 'Your trucks, vans and bikes'} actions={canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setOpen({ edit: null })}>Add vehicle</Button>} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <div className="px-4 pt-2"><Tabs value={tab} onChange={setTab} items={[{ value: 'all', label: 'All vehicles', icon: <Truck /> }, { value: 'due', label: 'Due soon', icon: <CalendarClock /> }]} /></div>
        {tab === 'due' && <DueTab key={`${s.branchId}|${version}`} onOpen={(id) => setOpen({ id })} />}
        {tab === 'all' && (
          <>
            <div className="flex flex-wrap gap-3 border-b border-line p-4">
              <div className="min-w-56 flex-1"><Input type="search" aria-label="Search vehicles" placeholder="Search registration, code, make or model" maxLength={100} icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} /></div>
              <div className="w-40">
                <Select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="">All types</option>
                  {VEHICLE_TYPES.map((k) => <option key={k} value={k}>{words(k)}</option>)}
                </Select>
              </div>
              <div className="w-44">
                <Select aria-label="Status" value={state} onChange={(e) => setState(e.target.value)}>
                  <option value="">Any status</option>
                  {['available', 'on_trip', 'unavailable', 'in_maintenance', 'retired'].map((k) => <option key={k} value={k}>{words(k)}</option>)}
                </Select>
              </div>
            </div>
            <DataTable
              rows={list.rows}
              loading={list.loading}
              rowKey={(v) => v.id}
              onRowClick={(v) => setOpen({ id: v.id })}
              columns={[
                { key: 'reg', header: 'Vehicle', cell: (v) => <><span className="font-medium">{v.registrationNumber}</span><span className="block text-xs text-muted">{v.code}</span></> },
                { key: 'type', header: 'Type', cell: (v) => <>{words(v.type)}{makeAndModel(v) && <span className="block text-xs text-muted">{makeAndModel(v)}</span>}</> },
                ...(s.branches.length > 1 ? [{ key: 'branch', header: 'Branch', cell: (v: Vehicle) => s.branches.find((b) => b.id === v.branchId)?.name ?? '—' }] : []),
                { key: 'capacity', header: 'Capacity', align: 'right', cell: (v) => (v.capacity == null ? '—' : `${num(v.capacity)} ${v.capacityUnit ?? ''}`) },
                { key: 'odometer', header: 'Odometer', align: 'right', cell: (v) => `${num(v.odometerKm)} km` },
                { key: 'status', header: 'Status', cell: (v) => <Badge status={vehicleState(v)}>{words(vehicleState(v))}</Badge> },
              ]}
              empty={
                q || type || state ? (
                  <EmptyState title="No vehicles match">Try another search or clear the filters.</EmptyState>
                ) : (
                  <EmptyState art={<Model kind="van" show3d={s.branding.show3d} motion={s.motion} size={120} />} title={branch ? `No vehicles in ${branch.name}` : 'No vehicles yet'}>{canAdd ? 'Add your first vehicle, then its documents, so it can take trips.' : 'Vehicles appear here once someone adds them.'}</EmptyState>
                )
              }
            />
            <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
          </>
        )}
      </Panel>
      {open && 'id' in open && <VehicleDrawer key={open.id} id={open.id} onClose={() => setOpen(null)} onChanged={changed} onEdit={(v) => setOpen({ edit: v })} />}
      {open && 'edit' in open && <VehicleForm vehicle={open.edit} onClose={() => setOpen(open.edit && { id: open.edit.id })} onSaved={(id) => { setOpen({ id }); changed(); }} />}
    </div>
  );
}
