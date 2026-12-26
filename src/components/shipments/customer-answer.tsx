/** What the receiver answered to "Are you ready?", until it leaves. The day they ask for is one tap; an address is changed by hand. */
'use client';
import { Button, Notice, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { day } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { FullShipment } from './types';

export function CustomerAnswer({ shipment: x, onSaved }: { shipment: FullShipment; onSaved: (x: FullShipment) => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  if (!x.customerAnswer || !['draft', 'assigned', 'ready'].includes(x.status)) return null;
  if (x.customerAnswer === 'yes') return <Notice tone="ok">The receiver said somebody will be there to receive it.</Notice>;
  const note = x.customerNote && `"${x.customerNote}"`;
  if (x.customerAnswer === 'wrong_address') return <Notice tone="warn" title="The receiver gave another address">{note} Change it before it leaves.</Notice>;
  const move = () => run(async () => {
    onSaved(await api<FullShipment>(`/shipments/${x.id}`, { method: 'PATCH', body: { expectedDeliveryFrom: x.customerDay, expectedDeliveryTo: x.customerDay } }));
    toast(`Moved to ${day(x.customerDay!)}.`);
  });
  return (
    <Notice tone="warn" title={`The receiver asks for ${day(x.customerDay!)}`}>
      {note}
      {error && <span className="block">{error}</span>}
      {s.can('shipments.manage') && (x.routeId ? <span className="block">It is on a route. Take it off the route to change the day.</span> : <span className="mt-2 block"><Button size="sm" variant="secondary" busy={busy} onClick={move}>Move it to that day</Button></span>)}
    </Notice>
  );
}
