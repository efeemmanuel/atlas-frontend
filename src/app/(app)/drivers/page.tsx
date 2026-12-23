/** Drivers: list with search and filters. A row opens the driver's page. Drivers are records, not logins. */
'use client';
import { Plus, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LicenceDate } from '@/components/fleet/driver-detail';
import { DriverForm } from '@/components/fleet/driver-form';
import { Driver, driverState } from '@/components/fleet/types';
import { Model } from '@/components/three/lazy';
import { ImportButton } from '@/components/imports/import-button';
import { Badge, Button, DataTable, EmptyState, Input, Notice, PageHeader, Pager, Panel, Select } from '@/components/ui';
import { words } from '@/lib/format';
import { useDebounced, useList } from '@/lib/records';
import { useSession } from '@/lib/session';

export default function DriversPage() {
  const s = useSession();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const [licence, setLicence] = useState('');
  const [adding, setAdding] = useState(false);
  // "Suspended" and "Inactive" are statuses; the others only mean something for active drivers.
  const isStatus = state === 'suspended' || state === 'inactive';
  const list = useList<Driver>('/drivers', { q: useDebounced(q).trim(), status: isStatus ? state : state && 'active', availability: isStatus ? '' : state, licenceExpiringWithinDays: licence, branchId: s.branchId });

  const branch = s.branches.find((b) => b.id === s.branchId);
  const canAdd = s.can('drivers.manage') && s.branches.some((b) => b.status === 'active');

  return (
    <div>
      <PageHeader title="Drivers" subtitle={branch ? `Drivers of ${branch.name}` : 'The people who take your goods out'} actions={<><ImportButton kind="drivers" />{canAdd && <Button icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Add driver</Button>}</>} />
      {list.error && <div className="mb-4"><Notice>{list.error}</Notice></div>}
      <Panel pad={false}>
        <div className="flex flex-wrap gap-3 border-b border-line p-4">
          <div className="min-w-56 flex-1"><Input type="search" aria-label="Search drivers" placeholder="Search name, code, phone or licence" maxLength={100} icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="w-40">
            <Select aria-label="Status" value={state} onChange={(e) => setState(e.target.value)}>
              <option value="">Any status</option>
              {['available', 'on_trip', 'off_duty', 'suspended', 'inactive'].map((k) => <option key={k} value={k}>{words(k)}</option>)}
            </Select>
          </div>
          <div className="w-56">
            <Select aria-label="Licence" value={licence} onChange={(e) => setLicence(e.target.value)}>
              <option value="">Any licence date</option>
              <option value="30">Expired or within 30 days</option>
              <option value="90">Expired or within 90 days</option>
            </Select>
          </div>
        </div>
        <DataTable
          rows={list.rows}
          loading={list.loading}
          rowKey={(d) => d.id}
          rowHref={(d) => `/drivers/${d.id}`}
          columns={[
            { key: 'name', header: 'Driver', cell: (d) => <><span className="font-medium">{d.fullName}</span><span className="block text-xs text-muted">{d.code}</span></> },
            { key: 'phone', header: 'Phone', className: 'whitespace-nowrap', cell: (d) => d.phone },
            ...(s.branches.length > 1 ? [{ key: 'branch', header: 'Branch', cell: (d: Driver) => s.branches.find((b) => b.id === d.branchId)?.name ?? '—' }] : []),
            { key: 'licence', header: 'Licence expires', className: 'whitespace-nowrap', cell: (d) => <LicenceDate date={d.licenceExpiresAt} /> },
            { key: 'status', header: 'Status', cell: (d) => <Badge status={driverState(d)}>{words(driverState(d))}</Badge> },
          ]}
          empty={
            q || state || licence ? (
              <EmptyState title="No drivers match">Try another search or clear the filters.</EmptyState>
            ) : (
              <EmptyState art={<Model kind="truck" show3d={s.branding.show3d} motion={s.motion} size={120} />} title={branch ? `No drivers in ${branch.name}` : 'No drivers yet'}>{canAdd ? 'Add your first driver to send out shipments.' : 'Drivers appear here once someone adds them.'}</EmptyState>
            )
          }
        />
        <Pager page={list.page} limit={list.limit} total={list.total} onChange={list.setPage} />
      </Panel>
      {adding && <DriverForm driver={null} onClose={() => setAdding(false)} onSaved={(id) => { setAdding(false); router.push(`/drivers/${id}`); }} />}
    </div>
  );
}
