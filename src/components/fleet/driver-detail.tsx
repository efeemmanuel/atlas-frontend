/** One rider's page, and what can be done: on or off duty, suspend, reinstate, deactivate. */
'use client';
import { MoreHorizontal, Rewind } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Confirm, Fact, Facts, FormDialog, Menu, MenuItem, Notice, Panel, RecordPage, Textarea, TextLink, useToast } from '@/components/ui';
import { RelatedShipments } from '@/components/related-list';
import { api } from '@/lib/api';
import { day, daysBack, words } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { RiderPay } from '@/components/rider-pay/panel';
import { OwnPageLink } from '@/components/own-page-link';
import { DriverForm } from './driver-form';
import { DriverCash } from '@/components/cash/panels';
import { PhoneAsks, PhoneLine, useRiderPhones } from './rider-phone';
import { AssignedPanel } from './assigned';
import { OutPanel } from './out-now';
import { Driver, driverState, employmentOf } from './types';

/** A licence date, marked when it has expired or will within 30 days. */
export function LicenceDate({ date }: { date: string }) {
  if (date < daysBack(0)) return <Badge status="expired">Expired {day(date)}</Badge>;
  if (date <= daysBack(-30)) return <Badge tone="warn">{day(date)}</Badge>;
  return day(date);
}

export function DriverDetail({ id }: { id: string }) {
  const s = useSession();
  const toast = useToast();
  const router = useRouter();
  const [d, setDriver] = useState<Driver>();
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState<'suspend' | 'deactivate' | null>(null);
  const [reason, setReason] = useState('');
  const { busy, error, setError, run } = useSave();
  const load = useCallback(() => api(`/drivers/${id}`).then(setDriver, (e) => setLoadError(e.message)), [id]);
  useEffect(() => {
    load();
  }, [load]);

  const act = (path: string, said: string, body?: object) =>
    run(async () => {
      await api(`/drivers/${id}/${path}`, { method: 'POST', body });
      await load();
      toast(`${d!.fullName} ${said}.`);
      setAsking(null);
    });
  const ask = (what: 'suspend' | 'deactivate') => {
    setError('');
    setReason('');
    setAsking(what);
  };
  const may = { manage: s.can('fleet.manage'), suspend: s.can('fleet.manage'), deactivate: s.can('fleet.manage') };
  const phones = useRiderPhones(id, s.can('shipments.dispatch') && !!d && d.status !== 'inactive');
  const onTrip = d?.availability === 'on_trip';

  return (
    <>
      <RecordPage
        back={{ href: '/drivers', label: 'Riders' }}
        title={d?.fullName ?? 'Rider'}
        badge={d && <Badge status={driverState(d)}>{words(driverState(d))}</Badge>}
        error={loadError}
        loading={!d}
        actions={
          <>
            {d && <Button variant="secondary" icon={<Rewind className="h-4 w-4" />} onClick={() => router.push(`/command-center/replay?rider=${d.id}`)}>Replay a day</Button>}
              {d && (may.manage || may.suspend || may.deactivate) && (
                <Menu trigger={() => <Button variant="secondary" busy={busy} icon={<MoreHorizontal className="h-4 w-4" />}>Change status</Button>}>
                  {may.manage && d.status === 'active' && !onTrip && (d.availability === 'available'
                    ? <MenuItem onClick={() => act('availability', 'is off duty', { availability: 'off_duty' })}>Off duty</MenuItem>
                    : <MenuItem onClick={() => act('availability', 'is available', { availability: 'available' })}>Back on duty</MenuItem>)}
                  {may.suspend && (d.status === 'active' ? <MenuItem danger onClick={() => ask('suspend')}>Suspend</MenuItem> : <MenuItem onClick={() => act('reinstate', 'reinstated')}>Reinstate</MenuItem>)}
                  {may.deactivate && d.status !== 'inactive' && !onTrip && <MenuItem danger onClick={() => ask('deactivate')}>Deactivate</MenuItem>}
                </Menu>
              )}
            {may.manage && d && <Button onClick={() => setEditing(true)}>Edit</Button>}
          </>
        }
        side={d && (
          <>
            {s.can('shipments.dispatch') && d.status !== 'inactive' && <OwnPageLink path={`/rider-pages/${d.id}`} name={d.fullName} phone={d.phone} sees="what they carry, the receivers' phones and the cash they hold" about={`${d.fullName} sees every delivery they carry and hands it over, without signing in and also without network.`} message={`${s.branding.name}: your deliveries are here, every day. Open it once with network, then it also works without:`} onNew={phones.load}><PhoneLine phones={phones.phones} /></OwnPageLink>}
            <Panel title="Details">
              <Facts>
                <Fact label="Code">{d.code}</Fact>
                <Fact label="Phone"><TextLink href={`tel:${d.phone}`}>{d.phone}</TextLink></Fact>
                <Fact label="Email">{d.email ?? '—'}</Fact>
                <Fact label="Works as">{employmentOf(d.employmentType)}</Fact>
                <Fact label="Licence number">{d.licenceNumber && `${d.licenceNumber}${d.licenceClass ? ` (class ${d.licenceClass})` : ''}`}</Fact>
                <Fact label="Licence expires">{d.licenceExpiresAt && <LicenceDate date={d.licenceExpiresAt} />}</Fact>
                {s.branches.length > 1 && <Fact label="Branch">{s.branches.find((b) => b.id === d.branchId)?.name ?? '—'}</Fact>}
                <Fact label="Emergency contact">{[d.emergencyContactName, d.emergencyContactPhone].filter(Boolean).join(' · ') || '—'}</Fact>
              </Facts>
            </Panel>
          </>
        )}
      >
        {error && !asking && <Notice>{error}</Notice>}
        {d && (
          <>
            {d.suspensionReason && <Notice title="Suspended">{d.suspensionReason}</Notice>}
            <PhoneAsks id={d.id} name={d.fullName} phones={phones.phones} setPhones={phones.setPhones} onChanged={phones.load} />
            <AssignedPanel driver={d} onChanged={load} />
            <DriverCash id={d.id} name={d.fullName} />
            <RiderPay id={d.id} />
            <OutPanel now={d.now} show="vehicle" />
            <RelatedShipments title="Deliveries" filters={{ driverId: d.id }} empty="No deliveries given to this rider yet." />
          </>
        )}
      </RecordPage>
      {d && editing && <DriverForm driver={d} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />}
      {asking === 'suspend' && (
        <FormDialog title={`Suspend ${d?.fullName}?`} submitLabel="Suspend rider" danger onClose={() => setAsking(null)} onSubmit={() => act('suspend', 'suspended', { reason })} busy={busy} error={error}>
          <p className="text-sm text-muted">They can&apos;t be given a delivery until reinstated.</p>
          <Textarea label="Reason" required maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </FormDialog>
      )}
      <Confirm open={asking === 'deactivate'} onClose={() => setAsking(null)} onConfirm={() => act('deactivate', 'deactivated')} title={`Deactivate ${d?.fullName}?`} confirmLabel="Deactivate" danger busy={busy}>
        <p>For riders who have left. You can reinstate them later.</p>
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
      </Confirm>
    </>
  );
}
