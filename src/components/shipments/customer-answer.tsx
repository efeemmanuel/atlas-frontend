/** What the receiver, or the client for them, said about being there, until it is delivered. The day they ask for is one tap; an address is changed by hand. */
'use client';
import { Button, Notice, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { clock, day } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession, useSay } from '@/lib/session';
import { FullShipment } from './types';

export function CustomerAnswer({ shipment: x, onSaved }: { shipment: FullShipment; onSaved: (x: FullShipment) => void }) {
  const say = useSay();
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  if (!x.customerAnswer || !['draft', 'assigned', 'ready', 'dispatched', 'in_transit'].includes(x.status)) return null;
  const left = ['dispatched', 'in_transit'].includes(x.status);
  if (x.customerAnswer === 'yes') return <Notice tone="ok">Somebody will be there to receive it{s.branding.tellReceivers ? '' : ', the client says'}.</Notice>;
  const note = x.customerNote && `"${x.customerNote}"`;
  if (x.customerAnswer === 'someone_else') return <Notice tone="info" title={`${x.customerPerson} receives it`}>{x.customerPersonPhone}{note && ` · ${note}`}. The rider sees this too.</Notice>;
  if (x.customerAnswer === 'leave_with') return <Notice tone="info" title={say('The receiver is not there. Leave it with:')}>{note}. The rider sees this too.</Notice>;
  if (x.customerAnswer === 'before') return <Notice tone="warn" title={`${say('The receiver')} leaves at ${clock(x.customerBefore!, s.branding.timezone)}`}>{note} {left ? 'It is put earlier in the order of the rider when it would be too late.' : 'Send it out in time.'}</Notice>;
  if (x.customerAnswer === 'wrong_address') return <Notice tone="warn" title={`${s.branding.tellReceivers ? say('The receiver') : 'The client'} gave another address`}>{note} {left ? 'It is on the road already: call the rider.' : 'Change it before it leaves.'}</Notice>;
  const move = () => run(async () => {
    onSaved(await api<FullShipment>(`/shipments/${x.id}`, { method: 'PATCH', body: { expectedDeliveryFrom: x.customerDay, expectedDeliveryTo: x.customerDay } }));
    toast(`Moved to ${day(x.customerDay!)}.`);
  });
  return (
    <Notice tone="warn" title={`${s.branding.tellReceivers ? say('The receiver') : 'The client'} asks for ${day(x.customerDay!)}`}>
      {note}
      {error && <span className="block">{error}</span>}
      {left ? <span className="block">It is on the road already: call the rider.</span> : s.can('shipments.manage') && (x.routeId ? <span className="block">It is on a route. Take it off the route to change the day.</span> : <span className="mt-2 block"><Button size="sm" variant="secondary" busy={busy} onClick={move}>Move it to that day</Button></span>)}
    </Notice>
  );
}
