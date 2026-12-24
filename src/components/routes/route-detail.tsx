/** One route: the map, each stop with what was planned and what really happened, and its next step. */
'use client';
import { Ban, Pencil, Printer, Send } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { span, useLive } from '@/components/command/data';
import { Badge, Button, Confirm, Fact, Facts, Meter, Notice, Panel, RecordPage, Steps, TextLink, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { ago, clock, day, exactMoney, money, words } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { LoadMeter } from './route-form';
import { RouteMap } from './route-map';
import { StopList } from './stop-list';
import { distance, FullRoute, RouteBadge, SOURCE, Stop, totalTime } from './types';

export function RouteDetail({ id }: { id: string }) {
  const s = useSession();
  const router = useRouter();
  const toast = useToast();
  const zone = s.branding.timezone, cur = s.branding.currency;
  const [version, setVersion] = useState(0);
  const { data: r, error } = useLive<FullRoute>(`/routes/${id}`, 20, version);
  const [asking, setAsking] = useState<'send' | 'cancel' | null>(null);
  const save = useSave();
  const act = (path: string, done: string) => save.run(async () => {
    await api(`/routes/${id}/${path}`, { method: 'POST', body: {} });
    toast(done);
    setAsking(null);
    setVersion((v) => v + 1);
  });
  const planned = r?.status === 'planned';
  const may = { change: !!r && s.canAt('shipments.assign', r.branchId), send: !!r && s.canAt('shipments.dispatch', r.branchId) };
  // Where two people count each load, a route leaves shipment by shipment.
  const counted = s.branding.checks.shipmentLoading;
  const right = (x: Stop) => {
    if (x.deliveredAt) return <><Badge tone="ok">{clock(x.deliveredAt, zone)}</Badge>{x.arrivesAt && <span className="block tabular-nums">planned {clock(x.arrivesAt, zone)}</span>}</>;
    if (['delivery_failed', 'returned'].includes(x.status)) return <Badge status={x.status}>{words(x.status)}</Badge>;
    if (x.expectedAt && x.kind === 'drop') return <><span className="block text-sm font-medium tabular-nums text-fg">About {clock(x.expectedAt, zone)}</span>{x.arrivesAt && <span className="block tabular-nums">planned {clock(x.arrivesAt, zone)}</span>}</>;
    return undefined;
  };
  return (
    <>
      <RecordPage
        back={{ href: '/routes', label: 'Routes' }}
        title={r?.number ?? 'Route'}
        badge={r && <RouteBadge status={r.status} />}
        subtitle={r && `${day(r.day)}, leaves ${r.start ?? ''} at ${clock(r.leavesAt, zone)}`}
        error={r ? '' : error}
        loading={!r}
        actions={r && r.status !== 'cancelled' && (
          <>
            {planned && may.change && <Button variant="ghost" icon={<Ban className="h-4 w-4" />} onClick={() => { save.setError(''); setAsking('cancel'); }}>Cancel route</Button>}
            <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Print the stops</Button>
            {planned && may.change && <Button variant="secondary" icon={<Pencil className="h-4 w-4" />} onClick={() => router.push(`/routes/${id}/edit`)}>Change</Button>}
            {planned && may.send && !counted && <Button icon={<Send className="h-4 w-4" />} onClick={() => { save.setError(''); setAsking('send'); }}>Send it out</Button>}
          </>
        )}
        steps={r && r.status !== 'cancelled' && <Steps label="Route progress" current={{ planned: 0, on_road: 1, done: 2, cancelled: 0 }[r.status]} finished={r.status === 'done'} items={[{ label: 'Planned', at: clock(r.leavesAt, zone) }, { label: 'On the road', at: r.leftAt ? clock(r.leftAt, zone) : undefined }, { label: 'Done', at: r.status === 'done' && r.lastAt ? clock(r.lastAt, zone) : undefined }]} />}
        side={r && (
          <>
            <Panel title="Who drives">
              <Facts>
                <Fact label="Driver">{r.driverId ? <TextLink href={`/drivers/${r.driverId}`}>{r.driver}</TextLink> : null}</Fact>
                <Fact label="Vehicle">{r.vehicleId ? <TextLink href={`/vehicles/${r.vehicleId}`}>{r.vehicle}</TextLink> : null}</Fact>
                <Fact label="Last seen">{r.position && ago(r.position.seenAt)}</Fact>
                <Fact label="Planned by">{r.plannedBy && (r.suggested ? `${r.plannedBy}, as Atlas suggested` : r.plannedBy)}</Fact>
              </Facts>
              {!r.driverId && !r.vehicleId && <p className="text-sm text-muted">Assigned.</p>}
            </Panel>
            <Panel title="Planned and real">
              <Facts>
                <Fact label="Distance">{distance(r.km)}</Fact>
                <Fact label="Really driven">{r.actual.km !== null && `${distance(r.actual.km)}${r.comesBack ? ', without the way back' : ''}`}</Fact>
                <Fact label="Time with stops">{totalTime(r)}</Fact>
                <Fact label="Really took">{r.actual.minutes !== null && `${span(r.actual.minutes)} to the last stop`}</Fact>
                <Fact label="Expected cost">{r.costs?.expected && money(r.costs.expected, cur)}</Fact>
                <Fact label="Costs recorded">{r.costs && r.costs.spent > 0 && exactMoney(r.costs.spent, cur)}</Fact>
              </Facts>
              <div className="mt-4"><LoadMeter load={r.load} /></div>
              <p className="mt-3 text-xs text-muted">{SOURCE[r.source]}</p>
            </Panel>
            {r.note && <Panel title="Note for the driver"><p className="whitespace-pre-line text-sm text-fg">{r.note}</p></Panel>}
          </>
        )}
      >
        {r && (
          <>
            {planned && counted && <Notice tone="neutral">Two people count every load here, so send this route out from each shipment: open it and choose Count the load.</Notice>}
            {r.status === 'cancelled' && <Notice tone="neutral">This route was cancelled. Its shipments wait for another one.</Notice>}
            {r.stops.length > 0 && (
              <>
                <Panel pad={false}>
                  <RouteMap className="h-[26rem] overflow-hidden rounded-panel" stops={r.stops} path={r.path} comesBack={r.comesBack} start={r.startLat !== null && r.startLng !== null ? { name: r.start ?? 'the warehouse', lat: r.startLat, lng: r.startLng } : null}
                    vehicle={r.position && { ...r.position, label: r.vehicle ?? 'The vehicle', type: r.vehicleType ?? 'truck' }} />
                </Panel>
                <Panel className="paper" title={`${r.number}, ${day(r.day)}`}>
                  <p className="hidden pb-4 text-sm text-fg print:block">{[r.driver, r.vehicle, `leaves ${r.start} at ${clock(r.leavesAt, zone)}`].filter(Boolean).join(' · ')}{r.note && <span className="block">{r.note}</span>}</p>
                  {r.status !== 'planned' && <div className="mb-5 print:hidden"><Meter label="Delivered" value={r.delivered} of={r.shipments} text={`${r.delivered} of ${r.shipments} delivered${r.failed ? `, ${r.failed} failed` : ''}`} /></div>}
                  <StopList stops={r.stops} zone={zone} links right={right} />
                  {planned && r.comesBack && r.backAt && <p className="mt-4 border-t border-line pt-4 text-sm text-muted">Back at {r.start} at about {clock(r.backAt, zone)}.</p>}
                </Panel>
              </>
            )}
          </>
        )}
      </RecordPage>
      <Confirm open={asking === 'send'} onClose={() => setAsking(null)} onConfirm={() => act('dispatch', `${r?.number} is on the road.`)} title={`Send out ${r?.number}?`} confirmLabel="Send it out" busy={save.busy}>
        <p>All {r?.shipments} shipments leave with {r?.driver ?? 'the driver'}, and their goods come out of stock. If one of them can&apos;t leave, none does.</p>
        {save.error && <div className="mt-3"><Notice>{save.error}</Notice></div>}
      </Confirm>
      <Confirm open={asking === 'cancel'} onClose={() => setAsking(null)} onConfirm={() => act('cancel', `${r?.number} cancelled.`)} title={`Cancel ${r?.number}?`} confirmLabel="Cancel route" danger busy={save.busy}>
        <p>The shipments stay, without a driver, and can go on another route.</p>
        {save.error && <div className="mt-3"><Notice>{save.error}</Notice></div>}
      </Confirm>
    </>
  );
}
