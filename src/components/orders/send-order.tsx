/** Sending an order with any rider or driver: their name, and a phone or email for their link. No vehicle or driver has to be on record. */
'use client';
import { useState } from 'react';
import { Link, LinkDialog, makeLink } from '@/components/shipments/shipment-actions';
import { FullShipment } from '@/components/shipments/types';
import { Checkbox, FormDialog, Input, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { todayIn } from '@/lib/format';
import { text, useForm, useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { FullOrder } from './types';

export function SendOrder({ order: o, onClose, onSent }: { order: FullOrder; onClose: () => void; /** `id`: the delivery that was made. */ onSent: (id: string) => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const today = todayIn(s.branding.timezone);
  const mayLeave = s.canAt('shipments.dispatch', o.branchId) && !s.branding.checks.shipmentLoading;
  const { f, set, bind } = useForm({ name: '', phone: '', email: '', plate: '', company: '', day: o.expectedDeliveryTo && o.expectedDeliveryTo > today ? o.expectedDeliveryTo : today, note: '', leaves: true });
  const [made, setMade] = useState<{ shipment: FullShipment; link: Link }>();

  const send = () => run(async () => {
    const x = await api<FullShipment>(`/orders/${o.id}/send`, {
      method: 'POST',
      body: { truckDriver: f.name.trim(), truckDriverPhone: text(f.phone) ?? undefined, truckDriverEmail: text(f.email) ?? undefined, truckPlate: text(f.plate) ?? undefined, providerName: text(f.company) ?? undefined, deliverOn: text(f.day) ?? undefined, note: text(f.note) ?? undefined },
    });
    // The delivery exists by now, so a problem below must not look like it doesn't.
    try {
      if (mayLeave && f.leaves) await api(`/shipments/${x.id}/dispatch`, { method: 'POST', body: {} });
      if (s.can('pod.record')) return setMade({ shipment: x, link: await makeLink(x.id, 'driver', f.email.trim() ? 'email' : undefined) });
    } catch (e) {
      toast(`${x.number} is saved, but: ${(e as Error).message}`, 'bad');
      return onSent(x.id);
    }
    toast(`${x.number}: ${f.name.trim()} carries it.`);
    onSent(x.id);
  });

  if (made) return <LinkDialog role="driver" shipment={made.shipment} made={made.link} onClose={() => onSent(made.shipment.id)} />;
  return (
    <FormDialog title={`Who carries ${o.number}?`} submitLabel="Send it" onClose={onClose} onSubmit={send} busy={busy} error={error}>
      <p className="text-sm text-muted">Any rider or driver you choose. They get a link on their phone, and you and your customer see where the goods are.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Their name" required maxLength={150} {...bind('name')} />
        <Input label="Phone" type="tel" maxLength={20} placeholder="0803 123 4567" required={!f.email.trim()} {...bind('phone')} />
        <Input label="Email" type="email" maxLength={254} help="Their link goes there by itself." {...bind('email')} />
        <Input label="Company" maxLength={150} placeholder="If they ride for one" {...bind('company')} />
        <Input label="Plate number" maxLength={20} value={f.plate} onChange={(e) => set({ plate: e.target.value.toUpperCase() })} />
        <Input label="Deliver on" type="date" {...bind('day')} />
      </div>
      <Textarea label="Note" rows={2} maxLength={1000} {...bind('note')} />
      {mayLeave && <Checkbox label="It leaves now" help={s.moduleOn('inventory') ? 'The goods go out of your stock.' : 'You can follow it from now on.'} checked={f.leaves} onChange={(e) => set({ leaves: e.target.checked })} />}
    </FormDialog>
  );
}
