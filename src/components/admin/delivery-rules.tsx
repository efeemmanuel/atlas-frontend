/** How a delivery is proved, and how long delivery links work. */
'use client';
import { useState } from 'react';
import { CHANNELS, MOMENTS } from '@/components/shipments/customer-updates';
import { Button, Checkbox, Input, Notice, Panel, Select, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { Organisation } from './types';

const WHEN: Record<keyof typeof MOMENTS, string> = { ready: 'The day before: will somebody be there to receive it?', on_the_way: 'It leaves, with the time it should arrive', delayed: 'It will be more than half an hour later than they were told', nearby: 'It is about 15 minutes away', delivered: 'It is delivered', failed: "It couldn't be delivered" };

export function DeliveryRules({ org, readOnly }: { org: Organisation; readOnly: boolean }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const start = { proofOfDeliveryRequired: org.settings.proofOfDeliveryRequired, proofMethod: org.settings.proofMethod as string, deliveryLinkHours: String(org.settings.deliveryLinkHours), lostSignalHours: String(org.settings.lostSignalHours ?? 2), stopMinutes: String(org.settings.stopMinutes ?? 30), offRouteKm: String(org.settings.offRouteKm ?? 2), askDriverMinutes: String(org.settings.askDriverMinutes ?? 10), tellArrivals: org.settings.tellArrivals ?? true, deliveriesUntil: String(org.settings.deliveriesUntil ?? 18), customerUpdates: org.settings.customerUpdates ?? false, customerUpdatesBy: (org.settings.customerUpdatesBy ?? 'email') as string, customerUpdatesWhen: org.settings.customerUpdatesWhen ?? Object.keys(MOMENTS) };
  const [saved, setSaved] = useState(start);
  const [f, setF] = useState(start);
  const save = () =>
    run(async () => {
      await api('/settings/organisation', { method: 'PATCH', body: { settings: { ...f, deliveryLinkHours: Number(f.deliveryLinkHours), lostSignalHours: Number(f.lostSignalHours), stopMinutes: Number(f.stopMinutes), offRouteKm: Number(f.offRouteKm), askDriverMinutes: Number(f.askDriverMinutes), deliveriesUntil: Number(f.deliveriesUntil) } } });
      setSaved(f);
      toast('Delivery settings saved.');
    });
  return (
    <Panel>
      <form onSubmit={(e) => { e.preventDefault(); if (!busy) save(); }}>
        <fieldset disabled={readOnly} className="min-w-0 space-y-5">
          {error && <Notice>{error}</Notice>}
          <Switch checked={f.proofOfDeliveryRequired} onChange={(v) => setF({ ...f, proofOfDeliveryRequired: v })} label="Receiver must confirm deliveries" help="When off, your staff can also mark a shipment delivered themselves." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="How they confirm" disabled={!f.proofOfDeliveryRequired} value={f.proofMethod} onChange={(e) => setF({ ...f, proofMethod: e.target.value })} help="A signature works at once. Codes go by SMS to the receiver's phone, so connect an SMS service under Integrations first.">
              <option value="code">Code</option>
              <option value="signature">Name and signature</option>
              <option value="both">Code and signature</option>
            </Select>
            <Input label="Delivery links work for (hours)" type="number" required min={1} max={720} value={f.deliveryLinkHours} onChange={(e) => setF({ ...f, deliveryLinkHours: e.target.value })} help="Applies to new links. A driver who shares their position on the road keeps theirs open." />
          </div>
          <div className="space-y-4 border-t border-line pt-5">
            <p className="text-sm font-medium text-fg">On the road</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Warn when nothing is heard for (hours)" type="number" required min={0} max={72} value={f.lostSignalHours} onChange={(e) => setF({ ...f, lostSignalHours: e.target.value })} help="For loads on the road that you track. 0 turns it off." />
              <Input label="A long stop is (minutes)" type="number" required min={0} max={1440} value={f.stopMinutes} onChange={(e) => setF({ ...f, stopMinutes: e.target.value })} help="Not at the customer or your warehouses. 0 turns it off." />
              <Input label="Off the planned road from (km)" type="number" required min={0} max={100} value={f.offRouteKm} onChange={(e) => setF({ ...f, offRouteKm: e.target.value })} help="Needs the traffic service, which knows the planned road. 0 turns it off." />
              <Input label="The driver has to answer within (minutes)" type="number" required min={0} max={240} value={f.askDriverMinutes} onChange={(e) => setF({ ...f, askDriverMinutes: e.target.value })} help="Atlas asks the driver first and tells the office only without an answer." />
              <Input label="Deliveries are taken until (hour)" type="number" required min={1} max={24} value={f.deliveriesUntil} onChange={(e) => setF({ ...f, deliveriesUntil: e.target.value })} help="After this hour on its last day a delivery counts as late." />
            </div>
            <Switch checked={f.tellArrivals} onChange={(v) => setF({ ...f, tellArrivals: v })} label="Tell the office when a load arrives" help="At the customer or at the warehouse it goes to. Zones on the map have their own choice." />
          </div>
          <div className="space-y-5 border-t border-line pt-5">
            <Switch checked={f.customerUpdates} onChange={(v) => setF({ ...f, customerUpdates: v })} label="Tell customers about their deliveries" help="Atlas sends each message by itself, once, with a link where they can follow it live." />
            {f.customerUpdates && (
              <>
                <div className="sm:w-72">
                  <Select label="Usually by" value={f.customerUpdatesBy} onChange={(e) => setF({ ...f, customerUpdatesBy: e.target.value })} help="A customer's own choice comes first. The service must be connected under Integrations.">
                    {Object.entries(CHANNELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </Select>
                </div>
                <div role="group" aria-label="When to tell them" className="space-y-2.5">
                  <p className="text-sm font-medium text-fg">When</p>
                  {Object.entries(WHEN).map(([k, v]) => <Checkbox key={k} label={v} checked={f.customerUpdatesWhen.includes(k)} onChange={(e) => setF({ ...f, customerUpdatesWhen: Object.keys(MOMENTS).filter((m) => (m === k ? e.target.checked : f.customerUpdatesWhen.includes(m))) })} />)}
                </div>
              </>
            )}
          </div>
          {!readOnly && <div className="flex justify-end"><Button type="submit" busy={busy} disabled={JSON.stringify(f) === JSON.stringify(saved)}>Save</Button></div>}
        </fieldset>
      </form>
    </Panel>
  );
}
