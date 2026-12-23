/** One vehicle: its details, documents and servicing, and what can be done with it. */
'use client';
import { MoreHorizontal } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Confirm, Drawer, Fact, Facts, Menu, MenuItem, Notice, Skeleton, Tabs, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { num, words } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { makeAndModel, Vehicle, vehicleState } from './types';
import { VehicleDocuments } from './vehicle-documents';
import { VehicleServicing } from './vehicle-servicing';

export function VehicleDrawer({ id, onClose, onChanged, onEdit }: { id: string; onClose: () => void; onChanged: () => void; onEdit: (v: Vehicle) => void }) {
  const s = useSession();
  const toast = useToast();
  const [v, setVehicle] = useState<Vehicle>();
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState<'details' | 'documents' | 'servicing'>('details');
  const [retiring, setRetiring] = useState(false);
  const { busy, error, setError, run } = useSave();
  const load = useCallback(() => api(`/vehicles/${id}`).then(setVehicle, (e) => setLoadError(e.message)), [id]);
  useEffect(() => {
    load();
  }, [load]);

  const act = (path: string, said: string, body?: object) =>
    run(async () => {
      setVehicle(await api(`/vehicles/${id}/${path}`, { method: 'POST', body }));
      toast(`${v!.registrationNumber} ${said}.`);
      setRetiring(false);
      onChanged();
    });
  const canManage = s.can('vehicles.manage') && !!v && v.status !== 'retired';
  const onTrip = v?.availability === 'on_trip';

  return (
    <>
      <Drawer open onClose={onClose} title={v?.registrationNumber ?? 'Vehicle'} footer={<><Button variant="secondary" onClick={onClose}>Close</Button>{canManage && <Button onClick={() => onEdit(v)}>Edit</Button>}</>}>
        {(loadError || (error && !retiring)) && <Notice>{loadError || error}</Notice>}
        {!v && !loadError && <Skeleton className="h-32 w-full" />}
        {v && (
          <>
            <div className="flex items-center justify-between gap-3">
              <Badge status={vehicleState(v)}>{words(vehicleState(v))}</Badge>
              {canManage && !onTrip && (
                <Menu trigger={() => <Button size="sm" variant="secondary" busy={busy} icon={<MoreHorizontal className="h-4 w-4" />}>Change status</Button>}>
                  {v.status === 'active' && (v.availability === 'available'
                    ? <MenuItem onClick={() => act('availability', 'marked unavailable', { availability: 'unavailable' })}>Mark unavailable</MenuItem>
                    : <MenuItem onClick={() => act('availability', 'is available', { availability: 'available' })}>Mark available</MenuItem>)}
                  {v.status === 'active'
                    ? <MenuItem onClick={() => act('maintenance/start', 'is in maintenance')}>Start maintenance</MenuItem>
                    : <MenuItem onClick={() => act('maintenance/end', 'is back from maintenance')}>End maintenance</MenuItem>}
                  <MenuItem danger onClick={() => { setError(''); setRetiring(true); }}>Retire vehicle</MenuItem>
                </Menu>
              )}
            </div>
            <Tabs value={tab} onChange={setTab} items={[{ value: 'details', label: 'Details' }, { value: 'documents', label: 'Documents' }, { value: 'servicing', label: 'Servicing' }]} />
            {tab === 'details' && (
              <Facts>
                <Fact label="Code">{v.code}</Fact>
                <Fact label="Type">{words(v.type)}</Fact>
                <Fact label="Make and model">{makeAndModel(v) || '—'}</Fact>
                <Fact label="Colour">{v.colour ?? '—'}</Fact>
                <Fact label="Capacity">{v.capacity == null ? '—' : `${num(v.capacity)} ${v.capacityUnit ?? ''}`}</Fact>
                <Fact label="Odometer">{num(v.odometerKm)} km</Fact>
                <Fact label="Ownership">{words(v.ownership)}</Fact>
                {s.branches.length > 1 && <Fact label="Branch">{s.branches.find((b) => b.id === v.branchId)?.name ?? '—'}</Fact>}
              </Facts>
            )}
            {tab === 'documents' && <VehicleDocuments vehicle={v} canManage={canManage} onChanged={onChanged} />}
            {tab === 'servicing' && <VehicleServicing vehicle={v} canManage={canManage} onChanged={() => { load(); onChanged(); }} />}
          </>
        )}
      </Drawer>
      <Confirm open={retiring} onClose={() => setRetiring(false)} onConfirm={() => act('retire', 'retired')} title={`Retire ${v?.registrationNumber}?`} confirmLabel="Retire vehicle" danger busy={busy}>
        <p>It stays on past records but never takes another trip. This can&apos;t be undone.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </>
  );
}
