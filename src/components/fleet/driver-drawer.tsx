/** One driver, and what can be done: on or off duty, suspend, reinstate, deactivate. */
'use client';
import { MoreHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge, Button, Confirm, Drawer, Fact, Facts, FormDialog, Menu, MenuItem, Notice, Skeleton, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day, daysBack, words } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Driver, driverState } from './types';

/** A licence date, marked when it has expired or will within 30 days. */
export function LicenceDate({ date }: { date: string }) {
  if (date < daysBack(0)) return <Badge status="expired">Expired {day(date)}</Badge>;
  if (date <= daysBack(-30)) return <Badge tone="warn">{day(date)}</Badge>;
  return day(date);
}

export function DriverDrawer({ id, onClose, onChanged, onEdit }: { id: string; onClose: () => void; onChanged: () => void; onEdit: (d: Driver) => void }) {
  const s = useSession();
  const toast = useToast();
  const [d, setDriver] = useState<Driver>();
  const [loadError, setLoadError] = useState('');
  const [asking, setAsking] = useState<'suspend' | 'deactivate' | null>(null);
  const [reason, setReason] = useState('');
  const { busy, error, setError, run } = useSave();
  useEffect(() => {
    api(`/drivers/${id}`).then(setDriver, (e) => setLoadError(e.message));
  }, [id]);

  const act = (path: string, said: string, body?: object) =>
    run(async () => {
      setDriver(await api(`/drivers/${id}/${path}`, { method: 'POST', body }));
      toast(`${d!.fullName} ${said}.`);
      setAsking(null);
      onChanged();
    });
  const ask = (what: 'suspend' | 'deactivate') => {
    setError('');
    setReason('');
    setAsking(what);
  };
  const canManage = s.can('drivers.manage');
  const onTrip = d?.availability === 'on_trip';

  return (
    <>
      <Drawer open onClose={onClose} title={d?.fullName ?? 'Driver'} footer={<><Button variant="secondary" onClick={onClose}>Close</Button>{canManage && d && <Button onClick={() => onEdit(d)}>Edit</Button>}</>}>
        {(loadError || (error && !asking)) && <Notice>{loadError || error}</Notice>}
        {!d && !loadError && <Skeleton className="h-32 w-full" />}
        {d && (
          <>
            <div className="flex items-center justify-between gap-3">
              <Badge status={driverState(d)}>{words(driverState(d))}</Badge>
              {canManage && (
                <Menu trigger={() => <Button size="sm" variant="secondary" busy={busy} icon={<MoreHorizontal className="h-4 w-4" />}>Change status</Button>}>
                  {d.status === 'active' && !onTrip && (d.availability === 'available'
                    ? <MenuItem onClick={() => act('availability', 'is off duty', { availability: 'off_duty' })}>Off duty</MenuItem>
                    : <MenuItem onClick={() => act('availability', 'is available', { availability: 'available' })}>Back on duty</MenuItem>)}
                  {d.status === 'active' ? <MenuItem danger onClick={() => ask('suspend')}>Suspend</MenuItem> : <MenuItem onClick={() => act('reinstate', 'reinstated')}>Reinstate</MenuItem>}
                  {d.status !== 'inactive' && !onTrip && <MenuItem danger onClick={() => ask('deactivate')}>Deactivate</MenuItem>}
                </Menu>
              )}
            </div>
            {d.suspensionReason && <Notice title="Suspended">{d.suspensionReason}</Notice>}
            <Facts>
              <Fact label="Code">{d.code}</Fact>
              <Fact label="Phone"><a href={`tel:${d.phone}`} className="text-brand hover:underline">{d.phone}</a></Fact>
              <Fact label="Email">{d.email ?? '—'}</Fact>
              <Fact label="Employment">{words(d.employmentType)}</Fact>
              <Fact label="Licence number">{d.licenceNumber}{d.licenceClass && ` (class ${d.licenceClass})`}</Fact>
              <Fact label="Licence expires"><LicenceDate date={d.licenceExpiresAt} /></Fact>
              {s.branches.length > 1 && <Fact label="Branch">{s.branches.find((b) => b.id === d.branchId)?.name ?? '—'}</Fact>}
              <Fact label="Emergency contact">{[d.emergencyContactName, d.emergencyContactPhone].filter(Boolean).join(' · ') || '—'}</Fact>
            </Facts>
          </>
        )}
      </Drawer>
      {asking === 'suspend' && (
        <FormDialog title={`Suspend ${d?.fullName}?`} submitLabel="Suspend driver" danger onClose={() => setAsking(null)} onSubmit={() => act('suspend', 'suspended', { reason })} busy={busy} error={error}>
          <p className="text-sm text-muted">They can&apos;t be given a shipment until reinstated.</p>
          <Textarea label="Reason" required maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </FormDialog>
      )}
      <Confirm open={asking === 'deactivate'} onClose={() => setAsking(null)} onConfirm={() => act('deactivate', 'deactivated')} title={`Deactivate ${d?.fullName}?`} confirmLabel="Deactivate" danger busy={busy}>
        <p>For drivers who have left. You can reinstate them later.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </>
  );
}
