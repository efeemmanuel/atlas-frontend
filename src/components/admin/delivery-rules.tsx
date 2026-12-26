/** How deliveries are paid and proved, what Atlas watches on the road, and who is told what. */
'use client';
import { useState } from 'react';
import { FEE_FROM, FeeFrom } from '@/components/cash/types';
import { PAY_HOW, PayHow } from '@/components/rider-pay/types';
import { CHANNELS, MOMENTS } from '@/components/shipments/customer-updates';
import { Button, Checkbox, Input, Notice, Panel, Select, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Organisation } from './types';

const EVERY = [5, 10, 15, 30, 60, 120, 180];
const WHEN: Record<Exclude<keyof typeof MOMENTS, 'where_now'>, string> = { ready: 'The day before: will somebody be there to receive it?', on_the_way: 'It leaves, with the time it should arrive', delayed: 'It will be more than half an hour later than they were told', nearby: 'It is about 15 minutes away', delivered: 'It is delivered', failed: "It couldn't be delivered" };

export function DeliveryRules({ org, readOnly }: { org: Organisation; readOnly: boolean }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const s = useSession();
  const { deliveryCode, proofOfDeliveryRequired: proof, proofMethod: how } = org.settings;
  const asked = (what: 'code' | 'signature') => (what === 'code' && deliveryCode) || (proof && (how === what || how === 'both'));
  const start = { feeFrom: org.settings.feeFrom, riderPay: org.settings.riderPay ?? 'none', riderPayValue: org.settings.riderPayValue ? String(org.settings.riderPayValue) : '', code: asked('code'), signature: asked('signature'), deliveryLinkHours: String(org.settings.deliveryLinkHours), lostSignalHours: String(org.settings.lostSignalHours ?? 2), stopMinutes: String(org.settings.stopMinutes ?? 30), offRouteKm: String(org.settings.offRouteKm ?? 2), askDriverMinutes: String(org.settings.askDriverMinutes ?? 10), tellArrivals: org.settings.tellArrivals ?? true, deliveriesUntil: String(org.settings.deliveriesUntil ?? 18), tellReceivers: org.settings.tellReceivers ?? false, customerUpdates: org.settings.customerUpdates ?? true, customerUpdatesBy: (org.settings.customerUpdatesBy ?? ['email']) as string[], customerUpdatesWhen: org.settings.customerUpdatesWhen ?? Object.keys(WHEN), customerUpdatesEvery: String(org.settings.customerUpdatesEvery ?? 0) };
  const [saved, setSaved] = useState(start);
  const [f, setF] = useState(start);
  const save = () =>
    run(async () => {
      const { code, signature, ...rest } = f;
      await api('/settings/organisation', { method: 'PATCH', body: { settings: { ...rest, riderPayValue: f.riderPay === 'none' ? 0 : Number(f.riderPayValue), deliveryCode: code, proofOfDeliveryRequired: signature, proofMethod: 'signature', deliveryLinkHours: Number(f.deliveryLinkHours), lostSignalHours: Number(f.lostSignalHours), stopMinutes: Number(f.stopMinutes), offRouteKm: Number(f.offRouteKm), askDriverMinutes: Number(f.askDriverMinutes), deliveriesUntil: Number(f.deliveriesUntil), customerUpdatesEvery: Number(f.customerUpdatesEvery) } } });
      setSaved(f);
      await s.reloadBranding();
      toast('Delivery settings saved.');
    });
  return (
    <Panel>
      <form onSubmit={(e) => { e.preventDefault(); if (!busy) save(); }}>
        <fieldset disabled={readOnly} className="min-w-0 space-y-5">
          {error && <Notice>{error}</Notice>}
          <div className="sm:w-1/2 sm:pr-2">
            <Select label="Who usually pays for a delivery" help="A new delivery starts with this. It can be changed on each one." value={f.feeFrom} onChange={(e) => setF({ ...f, feeFrom: e.target.value as FeeFrom })}>
              {Object.entries(FEE_FROM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="What a rider earns for a delivery" help="A rider who is paid another way has it on their own page. A change counts for deliveries from then on." value={f.riderPay} onChange={(e) => setF({ ...f, riderPay: e.target.value as PayHow })}>
              {Object.entries(PAY_HOW).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
            {f.riderPay !== 'none' && <Input label={f.riderPay === 'percent' ? 'Percentage' : `Amount (${org.currency})`} type="number" inputMode="decimal" required min={0.01} max={f.riderPay === 'percent' ? 100 : undefined} step="0.01" value={f.riderPayValue} onChange={(e) => setF({ ...f, riderPayValue: e.target.value })} />}
          </div>
          <Switch checked={f.code} onChange={(code) => setF({ ...f, code })} label="Only delivered with a code" help="The receiver says 4 digits to the rider once they have the goods. Without the code the rider takes a photo, and you are told." />
          <Switch checked={f.signature} onChange={(signature) => setF({ ...f, signature })} label="Also ask for a name and signature" help="On the rider's phone, at the door." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Delivery links work for (hours)" type="number" required min={1} max={720} value={f.deliveryLinkHours} onChange={(e) => setF({ ...f, deliveryLinkHours: e.target.value })} help="Applies to new links. A rider who shares their position on the road keeps theirs open." />
          </div>
          <div className="space-y-4 border-t border-line pt-5">
            <p className="text-sm font-medium text-fg">On the road</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Warn when nothing is heard for (hours)" type="number" required min={0} max={72} value={f.lostSignalHours} onChange={(e) => setF({ ...f, lostSignalHours: e.target.value })} help="For deliveries on the road that you track. 0 turns it off." />
              <Input label="A long stop is (minutes)" type="number" required min={0} max={600} value={f.stopMinutes} onChange={(e) => setF({ ...f, stopMinutes: e.target.value })} help="Not at the receiver or your own branches. 0 turns it off." />
              <Input label="Off the planned road from (km)" type="number" required min={0} max={50} value={f.offRouteKm} onChange={(e) => setF({ ...f, offRouteKm: e.target.value })} help="Needs the traffic service, which knows the planned road. 0 turns it off." />
              <Input label="The rider has to answer within (minutes)" type="number" required min={0} max={120} value={f.askDriverMinutes} onChange={(e) => setF({ ...f, askDriverMinutes: e.target.value })} help="Atlas asks the rider first and tells the office only without an answer." />
              <Input label="Deliveries are taken until (hour)" type="number" required min={1} max={24} value={f.deliveriesUntil} onChange={(e) => setF({ ...f, deliveriesUntil: e.target.value })} help="After this hour on its last day a delivery counts as late." />
            </div>
            <Switch checked={f.tellArrivals} onChange={(v) => setF({ ...f, tellArrivals: v })} label="Tell the office when a rider arrives" help="At the receiver. Zones on the map have their own choice." />
          </div>
          <div className="space-y-5 border-t border-line pt-5">
            <Switch checked={f.tellReceivers} onChange={(v) => setF({ ...f, tellReceivers: v })} label="Tell receivers directly" help="On: codes, messages and questions go to the receiver. Off: they go to the client, who tells their own customer." />
            <Switch checked={f.customerUpdates} onChange={(v) => setF({ ...f, customerUpdates: v })} label="Send messages about deliveries" help={`Atlas tells the ${f.tellReceivers ? 'receiver' : 'client'} by itself, with a link to follow it live.${!f.tellReceivers && f.code ? ' The message with the code always goes, also when this is off.' : ''}`} />
            {f.customerUpdates && (
              <>
                <div role="group" aria-label="How to tell them" className="space-y-2.5">
                  <p className="text-sm font-medium text-fg">By</p>
                  <div className="flex flex-wrap gap-x-6 gap-y-2.5">
                    {Object.entries(CHANNELS).map(([k, v]) => <Checkbox key={k} label={v} checked={f.customerUpdatesBy.includes(k)} onChange={(e) => setF({ ...f, customerUpdatesBy: Object.keys(CHANNELS).filter((c) => (c === k ? e.target.checked : f.customerUpdatesBy.includes(c))) })} />)}
                  </div>
                  <p className="text-xs text-muted">Each one ticked gets every message. A client&apos;s own choice comes first. SMS and WhatsApp cost money per message. Connect the services under Integrations.</p>
                  {!f.customerUpdatesBy.length && <Notice tone="warn">Tick at least one.</Notice>}
                </div>
                <div role="group" aria-label="When to tell them" className="space-y-2.5">
                  <p className="text-sm font-medium text-fg">When</p>
                  {Object.entries(WHEN).map(([k, v]) => <Checkbox key={k} label={v} checked={f.customerUpdatesWhen.includes(k)} onChange={(e) => setF({ ...f, customerUpdatesWhen: Object.keys(WHEN).filter((m) => (m === k ? e.target.checked : f.customerUpdatesWhen.includes(m))) })} />)}
                </div>
                <div className="space-y-4">
                  <Switch checked={f.customerUpdatesEvery !== '0'} onChange={(v) => setF({ ...f, customerUpdatesEvery: v ? '15' : '0' })} label="Keep telling them where it is" help="While it is on the road they hear where the goods are and when they arrive. It stops by itself when they arrive." />
                  {f.customerUpdatesEvery !== '0' && (
                    <>
                      <div className="sm:w-72">
                        <Select label="Send it every" value={f.customerUpdatesEvery} onChange={(e) => setF({ ...f, customerUpdatesEvery: e.target.value })}>
                          {EVERY.map((n) => <option key={n} value={n}>{n < 60 ? `${n} minutes` : n === 60 ? 'hour' : `${n / 60} hours`}</option>)}
                        </Select>
                      </div>
                      <p className="text-xs text-muted">Only while the rider shares their position. Atlas skips a message when nothing changed, and at night unless it arrives within two hours. They can stop these messages on their page.</p>
                      {Number(f.customerUpdatesEvery) < 30 && f.customerUpdatesBy.some((c) => c !== 'email') && <Notice tone="warn">SMS and WhatsApp cost money per message. A trip of 6 hours can be up to {(360 / Number(f.customerUpdatesEvery)) * f.customerUpdatesBy.filter((c) => c !== 'email').length} messages for one person.</Notice>}
                    </>
                  )}
                </div>
              </>
            )}
          </div>
          {!readOnly && <div className="flex justify-end"><Button type="submit" busy={busy} disabled={JSON.stringify(f) === JSON.stringify(saved) || (f.customerUpdates && !f.customerUpdatesBy.length)}>Save</Button></div>}
        </fieldset>
      </form>
    </Panel>
  );
}
