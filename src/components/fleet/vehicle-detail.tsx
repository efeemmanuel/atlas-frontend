/** One vehicle's page: its details, documents and servicing, and what can be done with it. */
'use client';
import { MoreHorizontal } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Confirm, Fact, Facts, Menu, MenuItem, Notice, Panel, RecordPage, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { num, words } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { HirePanel } from '@/components/hires/panels';
import { AssignedPanel } from './assigned';
import { OutPanel } from './out-now';
import { makeAndModel, Vehicle, vehicleState } from './types';
import { VehicleDocuments } from './vehicle-documents';
import { VehicleForm } from './vehicle-form';
import { VehicleResults } from './vehicle-results';
import { VehicleServicing } from './vehicle-servicing';

export function VehicleDetail({ id }: { id: string }) {
  const s = useSession();
  const toast = useToast();
  const [v, setVehicle] = useState<Vehicle>();
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState(false);
  const [retiring, setRetiring] = useState(false);
  const { busy, error, setError, run } = useSave();
  const load = useCallback(() => api(`/vehicles/${id}`).then(setVehicle, (e) => setLoadError(e.message)), [id]);
  useEffect(() => {
    load();
  }, [load]);

  const act = (path: string, said: string, body?: object) =>
    run(async () => {
      await api(`/vehicles/${id}/${path}`, { method: 'POST', body });
      await load();
      toast(`${v!.registrationNumber} ${said}.`);
      setRetiring(false);
    });
  const may = (what: string) => s.can(`vehicles.${what}`) && !!v && v.status !== 'retired';
  const onTrip = v?.availability === 'on_trip';

  return (
    <>
      <RecordPage
        back={{ href: '/vehicles', label: 'Vehicles' }}
        title={v?.registrationNumber ?? 'Vehicle'}
        badge={v && <><Badge status={vehicleState(v)}>{words(vehicleState(v))}</Badge>{v.given && <Badge tone="info">With {v.given.name}</Badge>}</>}
        error={loadError}
        loading={!v}
        actions={
          <>
              {v && !onTrip && (may('manage') || may('maintenance') || may('retire')) && (
                <Menu trigger={() => <Button variant="secondary" busy={busy} icon={<MoreHorizontal className="h-4 w-4" />}>Change status</Button>}>
                  {may('manage') && v.status === 'active' && (v.availability === 'available'
                    ? <MenuItem onClick={() => act('availability', 'marked unavailable', { availability: 'unavailable' })}>Mark unavailable</MenuItem>
                    : <MenuItem onClick={() => act('availability', 'is available', { availability: 'available' })}>Mark available</MenuItem>)}
                  {may('maintenance') && (v.status === 'active'
                    ? <MenuItem onClick={() => act('maintenance/start', 'is in maintenance')}>Start maintenance</MenuItem>
                    : <MenuItem onClick={() => act('maintenance/end', 'is back from maintenance')}>End maintenance</MenuItem>)}
                  {may('retire') && <MenuItem danger onClick={() => { setError(''); setRetiring(true); }}>Retire vehicle</MenuItem>}
                </Menu>
              )}
            {may('manage') && <Button onClick={() => setEditing(true)}>Edit</Button>}
          </>
        }
        side={v && (
          <Panel title="Details">
              <Facts>
                <Fact label="Code">{v.code}</Fact>
                <Fact label="Type">{words(v.type)}</Fact>
                <Fact label="Make and model">{makeAndModel(v) || '—'}</Fact>
                <Fact label="Colour">{v.colour ?? '—'}</Fact>
                <Fact label="Capacity">{v.capacity == null ? '—' : `${num(v.capacity)} ${v.capacityUnit ?? ''}`}</Fact>
                <Fact label="Odometer">{num(v.odometerKm)} km</Fact>
                {v.kmPerLitre != null && <Fact label="Km on a litre">{num(v.kmPerLitre)}</Fact>}
                <Fact label="Ownership">{words(v.ownership)}</Fact>
                {s.branches.length > 1 && <Fact label="Branch">{s.branches.find((b) => b.id === v.branchId)?.name ?? '—'}</Fact>}
              </Facts>
          </Panel>
        )}
      >
        {error && !retiring && <Notice>{error}</Notice>}
        {v && (
          <>
            <AssignedPanel vehicle={v} onChanged={load} />
            <HirePanel by="vehicle" id={v.id} name={v.registrationNumber} empty="Not given out to a paying driver or a client." out={!!v.given} stopped={v.status === 'retired'} />
            <OutPanel now={v.now} show="driver" />
            {s.moduleOn('costs') && s.can('costs.view') && <VehicleResults id={v.id} />}
            <VehicleDocuments vehicle={v} canManage={may('documents')} />
            <VehicleServicing vehicle={v} canManage={may('maintenance')} onChanged={load} />
          </>
        )}
      </RecordPage>
      {v && editing && <VehicleForm vehicle={v} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />}
      <Confirm open={retiring} onClose={() => setRetiring(false)} onConfirm={() => act('retire', 'retired')} title={`Retire ${v?.registrationNumber}?`} confirmLabel="Retire vehicle" danger busy={busy}>
        <p>It stays on past records but never takes another trip. This can&apos;t be undone.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </>
  );
}
