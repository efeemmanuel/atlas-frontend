/** Which driver a vehicle is assigned to, and which vehicle a driver has. The same arrangement seen from both pages; who is out right now is in `out-now.tsx`. */
'use client';
import { useState } from 'react';
import { Button, Confirm, FormDialog, Notice, Panel, SearchSelect, TextLink, useToast } from '@/components/ui';
import { Option } from '@/components/ui/search-select';
import { api, ApiError } from '@/lib/api';
import { when, words } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Driver, employmentOf, Vehicle } from './types';

type Props = { onChanged: () => void } & ({ vehicle: Vehicle; driver?: undefined } | { driver: Driver; vehicle?: undefined });

export function AssignedPanel({ vehicle, driver, onChanged }: Props) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const [doing, setDoing] = useState<'give' | 'take' | null>(null);
  const [picked, setPicked] = useState<Option | null>(null);
  /** The API's words when the driver has another vehicle: asked before moving them. */
  const [has, setHas] = useState('');
  const a = vehicle ? vehicle.assigned : driver.assigned;
  if (a === undefined) return null;
  const name = vehicle ? vehicle.assigned?.name : driver.assigned?.registration;
  const may = s.can('vehicles.manage') && s.can('drivers.view') && (vehicle ? vehicle.status !== 'retired' && vehicle.given?.to !== 'driver' : driver.status === 'active');
  const close = () => { setDoing(null); setPicked(null); setHas(''); setError(''); };
  const post = (vehicleId: string, driverId: string | null, move = false) => api(`/vehicles/${vehicleId}/driver`, { method: 'POST', body: { driverId, ...(move && { move }) } });

  const give = (move = false) => picked && run(async () => {
    try {
      await post(vehicle ? vehicle.id : picked.id, vehicle ? picked.id : driver.id, move);
    } catch (e) {
      if (!move && e instanceof ApiError && e.code === 'DRIVER_HAS_VEHICLE') return setHas(e.message);
      throw e;
    }
    toast(vehicle ? `${vehicle.registrationNumber} is now ${picked.label}'s.` : `${picked.label} is now ${driver.fullName}'s.`);
    close();
    onChanged();
  });
  const take = () => run(async () => {
    await post(vehicle ? vehicle.id : a!.id, null);
    toast('Taken back.');
    close();
    onChanged();
  });

  return (
    <Panel
      title={vehicle ? 'Assigned driver' : 'Assigned vehicle'}
      action={may && (
        <span className="flex flex-wrap items-center gap-2">
          {a && <Button size="sm" variant="ghost" onClick={() => setDoing('take')}>Take back</Button>}
          <Button size="sm" variant="secondary" onClick={() => setDoing('give')}>{a ? 'Change' : vehicle ? 'Assign a driver' : 'Assign a vehicle'}</Button>
        </span>
      )}
    >
      {a ? (
        <p className="text-sm">
          <TextLink href={vehicle ? `/drivers/${a.id}` : `/vehicles/${a.id}`}>{name}</TextLink>
          <span className="mt-1 block text-xs text-muted">{!vehicle && driver.assigned && `${words(driver.assigned.type)} · `}Since {when(a.since, s.branding.timezone)}</span>
        </p>
      ) : <p className="text-sm text-muted">{!vehicle ? 'No vehicle yet.' : vehicle.given ? `No driver. ${vehicle.given.name} has this vehicle.` : 'Nobody has this vehicle yet.'}</p>}

      {doing === 'give' && (
        <FormDialog title={vehicle ? `Who gets ${vehicle.registrationNumber}?` : `Which vehicle does ${driver.fullName} get?`} submitLabel={has ? 'Move them' : 'Assign'} onClose={close} onSubmit={() => give(!!has)} busy={busy} error={error}>
          <p className="text-sm text-muted">They keep it until you change it. A delivery can still go to somebody else.</p>
          {vehicle ? (
            <SearchSelect label="Driver" required placeholder="Search name, code or phone" empty="No active drivers yet." value={picked} onChange={(o) => { setPicked(o); setHas(''); }} url={(q) => `/drivers?status=active&q=${q}`} toOption={(d: Driver) => ({ id: d.id, label: d.fullName, note: d.assigned ? `Has ${d.assigned.registration}` : employmentOf(d.employmentType) })} />
          ) : (
            <SearchSelect label="Vehicle" required placeholder="Search registration, make or model" empty="No vehicles yet." value={picked} onChange={(o) => { setPicked(o); setHas(''); }} url={(q) => `/vehicles?status=active&q=${q}`} toOption={(v: Vehicle) => ({ id: v.id, label: v.registrationNumber, note: v.assigned ? `With ${v.assigned.name}` : words(v.type) })} />
          )}
          {has && <Notice tone="warn" title={has}>If you go on, they give that one back.</Notice>}
        </FormDialog>
      )}
      <Confirm open={doing === 'take'} onClose={close} onConfirm={take} title={vehicle ? `Take ${vehicle.registrationNumber} back from ${name}?` : `Take ${name} back from ${driver.fullName}?`} confirmLabel="Take back" busy={busy}>
        <p>The vehicle is then nobody&apos;s until you assign it again. Deliveries already planned stay as they are.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </Panel>
  );
}
