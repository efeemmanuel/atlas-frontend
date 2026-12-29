/** Settings: how Atlas works for this business, in six topics on one page. A switch counts at once; the numbers have their own Save. What is off stays out of the screens (`useSession().branding.switches`), and the API refuses it too. */
'use client';
import { ReactNode, useState } from 'react';
import { KINDS } from '@/components/kinds';
import { FeeFrom, payersFor, payerWords } from '@/components/cash/types';
import { useGet } from '@/components/platform/types';
import { PAY_HOW, PayHow } from '@/components/rider-pay/types';
import { CHANNELS, MOMENTS } from '@/components/shipments/customer-updates';
import { Button, Checkbox, Confirm, Fold, Input, Notice, Panel, Select, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Approvals } from './approvals';
import { OwnerMessages } from './owner-messages';
import { Organisation } from './types';

type Rules = Organisation['settings'];
type Way = Rules['customerUpdatesBy'][number];
export type Save = (change: Partial<Rules>, said?: string) => Promise<boolean>;
export interface TopicProps { o: Rules; save: Save; off: boolean; currency: string }

const EVERY = [5, 10, 15, 30, 60, 120, 180];
const WHEN: Record<Exclude<keyof typeof MOMENTS, 'where_now'>, string> = { ready: 'The day before: will somebody be there to receive it?', on_the_way: 'It leaves, with the time it should arrive', delayed: 'It will be more than half an hour later than they were told', nearby: 'It is about 15 minutes away', delivered: 'It is delivered', failed: "It couldn't be delivered" };

export function Ways({ org, onSaved, readOnly }: { org: Organisation; onSaved: (org: Organisation) => void; readOnly: boolean }) {
  const s = useSession();
  return (
    <div className="space-y-4">
      {([[s.branding.switches.clients ? 'Clients and receivers' : 'Customers', Clients], ['At the door', Door], ['Money', Money], ['On the road', Road], ['Atlas helps you', Help], ['Your team', Approvals]] as const).map(([title, Topic]) => (
        <TopicPanel key={title} title={title} org={org} onSaved={onSaved} readOnly={readOnly}>{(p) => <Topic {...p} />}</TopicPanel>
      ))}
    </div>
  );
}

/** Each topic saves by itself, so what went wrong is said where it was pressed. */
function TopicPanel({ title, org, onSaved, readOnly, children }: { title: string; org: Organisation; onSaved: (org: Organisation) => void; readOnly: boolean; children: (p: TopicProps) => ReactNode }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const save: Save = async (change, said = 'Saved.') => {
    let ok = false;
    await run(async () => {
      const next = await api<Organisation>('/settings/organisation', { method: 'PATCH', body: { settings: change } });
      onSaved({ ...org, settings: { ...org.settings, ...next.settings } });
      await s.reloadBranding();
      toast(said);
      ok = true;
    });
    return ok;
  };
  return (
    <Panel title={title}>
      <div className="space-y-5">
        {error && <Notice>{error}</Notice>}
        {children({ o: org.settings, save, off: readOnly || busy, currency: org.currency })}
      </div>
    </Panel>
  );
}

function Clients({ o, save, off }: TopicProps) {
  const [asking, setAsking] = useState<Way | null>(null);
  const own = o.delivers === 'own', who = own ? 'customer' : o.tellReceivers ? 'receiver' : 'client', ways = Object.keys(CHANNELS) as Way[], paid = o.customerUpdatesBy.filter((w) => w !== 'email');
  const by = (way: Way, on: boolean) => save({ customerUpdatesBy: ways.filter((w) => (w === way ? on : o.customerUpdatesBy.includes(w))) });
  return (
    <>
      <Select label="What you deliver" disabled={off} value={o.delivers ?? 'others'} onChange={(e) => save({ delivers: e.target.value as 'others' | 'own' })} help="It can change only while no delivery, cash or request is open.">
        {KINDS.map((k) => <option key={k.value} value={k.value}>{k.short}</option>)}
      </Select>
      {!own && <Switch checked={o.tellReceivers} disabled={off} onChange={(tellReceivers) => save({ tellReceivers })} label="Tell receivers directly" help="On: codes, messages and questions go to the receiver. Off: they go to the client, who tells their own customer." />}
      <Switch checked={o.customerUpdates} disabled={off} onChange={(customerUpdates) => save({ customerUpdates })} label="Send messages about deliveries" help={`Atlas tells the ${who} by itself.${!o.tellReceivers && o.deliveryCode ? ' The message with the code always goes, also when this is off.' : ''}`} />
      {o.customerUpdates && (
        <Fold label="Which messages, and how">
          <div role="group" aria-label="How to tell them" className="space-y-2.5">
            <p className="text-sm font-medium text-fg">By</p>
            <div className="flex flex-wrap gap-x-6 gap-y-2.5">
              {ways.map((w) => <Checkbox key={w} label={CHANNELS[w]} checked={o.customerUpdatesBy.includes(w)} disabled={off || (o.customerUpdatesBy.length === 1 && o.customerUpdatesBy[0] === w)} onChange={(e) => { if (e.target.checked && w !== 'email') setAsking(w); else void by(w, e.target.checked); }} />)}
            </div>
            <p className="text-xs text-muted">Each one ticked gets every message.{!own && <> A client&apos;s own choice comes first.</>} Connect the services under Integrations.</p>
            {paid.length > 0 && <Notice tone="warn">{paid.map((w) => CHANNELS[w]).join(' and ')} {paid.length > 1 ? 'cost' : 'costs'} money per message.</Notice>}
          </div>
          <div role="group" aria-label="When to tell them" className="space-y-2.5">
            <p className="text-sm font-medium text-fg">When</p>
            {Object.entries(WHEN).map(([k, v]) => <Checkbox key={k} label={v} disabled={off} checked={o.customerUpdatesWhen.includes(k)} onChange={(e) => save({ customerUpdatesWhen: Object.keys(WHEN).filter((m) => (m === k ? e.target.checked : o.customerUpdatesWhen.includes(m))) })} />)}
          </div>
          <Switch checked={!!o.customerUpdatesEvery} disabled={off} onChange={(on) => save({ customerUpdatesEvery: on ? 15 : 0 })} label="Keep telling them where it is" help="While it is on the road, and the rider shares their position. It stops by itself when they arrive, and at night." />
          {!!o.customerUpdatesEvery && (
            <>
              <div className="sm:w-72"><Select label="Send it every" disabled={off} value={String(o.customerUpdatesEvery)} onChange={(e) => save({ customerUpdatesEvery: Number(e.target.value) })}>{EVERY.map((n) => <option key={n} value={n}>{n < 60 ? `${n} minutes` : n === 60 ? 'hour' : `${n / 60} hours`}</option>)}</Select></div>
              {paid.length > 0 && <Notice tone="warn">A trip of 2 hours can be up to {Math.floor(120 / o.customerUpdatesEvery) * paid.length} paid messages for one person.</Notice>}
            </>
          )}
        </Fold>
      )}
      {!own && <Switch checked={o.clientPages} disabled={off} onChange={(clientPages) => save({ clientPages })} label="A page for each client" help="Clients follow their deliveries of today and find the codes there. Off: their links stop working." />}
      {!own && o.clientPages && <Switch checked={o.clientRequests} disabled={off} onChange={(clientRequests) => save({ clientRequests })} label="Clients can send you deliveries" help="From their page. You accept each one and set the price." />}
      {!own && o.clientPages && <Switch checked={o.customerLinks} disabled={off} onChange={(customerLinks) => save({ customerLinks })} label="Clients can share a link with their customer" help="It shows one delivery, and closes by itself when that is over. Off: links already shared stop working." />}
      <Switch checked={o.riderOnMap} disabled={off} onChange={(riderOnMap) => save({ riderOnMap })} label="Show the rider on a map" help={`On the ${who}'s page, once the rider is on the way to them. Never while the rider goes to somebody else first. Off: they still see the time.`} />
      <Confirm open={!!asking} onClose={() => setAsking(null)} onConfirm={() => { void by(asking!, true); setAsking(null); }} title={`${asking ? CHANNELS[asking] : ''} costs money`} confirmLabel="Turn it on">
        You pay for every message, and a delivery can send up to {o.customerUpdatesWhen.length + 1}{o.customerUpdatesEvery ? ', more while Atlas keeps telling them where it is' : ''}. The service you connect under Integrations sets the price. Email costs nothing extra.
      </Confirm>
    </>
  );
}

function Door({ o, save, off }: TopicProps) {
  // Before the code had a switch of its own it was one way of proof.
  const code = o.deliveryCode || (o.proofOfDeliveryRequired && o.proofMethod !== 'signature'), signature = o.proofOfDeliveryRequired && o.proofMethod !== 'code';
  const proof = (c: boolean, s: boolean) => save({ deliveryCode: c, proofOfDeliveryRequired: s, proofMethod: 'signature' });
  return (
    <>
      <Switch checked={code} disabled={off} onChange={(v) => proof(v, signature)} label="Only delivered with a code" help="They say 4 digits to the rider once they have the goods. Without the code the rider takes a photo, and the delivery waits for you under Needs attention." />
      <Switch checked={signature} disabled={off} onChange={(v) => proof(code, v)} label="Also ask for a name and signature" help="On the rider's phone, at the door." />
      <Switch checked={o.photoAlways} disabled={off} onChange={(photoAlways) => save({ photoAlways })} label="A photo at every delivery" help="Also when the code was right. It takes the rider a moment more, and some mobile data." />
    </>
  );
}

function Money({ o, save, off, currency }: TopicProps) {
  const s = useSession();
  const [how, setHow] = useState<PayHow>();
  const pay = how ?? o.riderPay ?? 'none';
  const { clients } = s.branding.switches, payers = payersFor(o.cashAtDoor, true, clients);
  return (
    <>
      <Switch checked={o.cashAtDoor} disabled={off} onChange={(cashAtDoor) => save({ cashAtDoor })} label="Collect money at the door" help="For the goods, or for the delivery. Off: everything about cash goes away. You can only switch it off once all of it is settled." />
      {o.cashAtDoor && s.branding.approvals === 'important' && <NumberField label={`Count cash twice from (${currency})`} help="Below this one count is enough, when nothing is missing. 0: always twice." value={o.cashSecondCountFrom ?? 0} min={0} off={off} onSave={(cashSecondCountFrom) => save({ cashSecondCountFrom })} />}
      <Switch checked={o.closeDay} disabled={off} onChange={(closeDay) => save({ closeDay })} label="Close the day" help="A page that says what each rider still has and what waits for the office." />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Who usually pays for a delivery" help="A new delivery starts with this. It can be changed on each one." disabled={off} value={o.feeFrom} onChange={(e) => save({ feeFrom: e.target.value as FeeFrom })}>
          {payers.map((k) => <option key={k} value={k}>{payerWords(k, clients)}</option>)}
        </Select>
        <Select label="What a rider earns for a delivery" help="A rider who is paid another way has it on their own page. A change counts from then on." disabled={off} value={pay} onChange={(e) => { const v = e.target.value as PayHow; if (v === 'none') { setHow(undefined); void save({ riderPay: 'none', riderPayValue: 0 }); } else setHow(v); }}>
          {Object.entries(PAY_HOW).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </div>
      {pay !== 'none' && <NumberField key={pay} label={pay === 'percent' ? 'Percentage of the price' : `Amount for each delivery (${currency})`} value={pay === o.riderPay ? (o.riderPayValue ?? 0) : 0} min={0.01} max={pay === 'percent' ? 100 : undefined} off={off} onSave={async (riderPayValue) => { const ok = await save({ riderPay: pay, riderPayValue }); if (ok) setHow(undefined); return ok; }} />}
    </>
  );
}

/** One number, saved when somebody says so: half a number typed must never count. */
function NumberField({ label, help, value, min, max, off, onSave }: { label: string; help?: string; value: number; min: number; max?: number; off: boolean; onSave: (n: number) => Promise<boolean> }) {
  const [typed, setTyped] = useState<string>();
  const now = value ? String(value) : min ? '' : '0';
  return (
    <form className="flex items-start gap-3" onSubmit={(e) => { e.preventDefault(); void onSave(Number(typed)).then((ok) => ok && setTyped(undefined)); }}>
      <div className="min-w-0 flex-1 sm:max-w-72"><Input label={label} type="number" inputMode="decimal" required min={min} max={max} step="0.01" disabled={off} help={help} value={typed ?? now} onChange={(e) => setTyped(e.target.value)} /></div>
      {typed !== undefined && typed !== now && <div className="pt-6"><Button type="submit" disabled={off}>Save</Button></div>}
    </form>
  );
}

const NUMBERS = [
  { k: 'deliveriesUntil', label: 'Deliveries are taken until (hour)', min: 1, max: 24, help: 'After this hour on its last day a delivery counts as late.' },
  { k: 'lostSignalHours', label: 'Warn when nothing is heard for (hours)', min: 0, max: 72, help: 'For deliveries on the road that you track. 0 turns it off.' },
  { k: 'stopMinutes', label: 'A long stop is (minutes)', min: 0, max: 600, help: 'Not at the door or your own branches. 0 turns it off.' },
  { k: 'offRouteKm', label: 'Off the planned road from (km)', min: 0, max: 50, help: 'Needs the traffic service, which knows the planned road. 0 turns it off.' },
  { k: 'askDriverMinutes', label: 'The rider has to answer within (minutes)', min: 0, max: 120, help: 'Atlas asks the rider first and tells the office only without an answer.' },
  { k: 'deliveryLinkHours', label: 'Delivery links work for (hours)', min: 1, max: 720, help: 'For new links to one delivery. A rider who shares their position keeps theirs open.' },
] as const;
interface AlertRules { shipmentLate: { enabled: boolean }; vehicleDue: { enabled: boolean; days: number }; licenceDue: { enabled: boolean; days: number } }
const DUE = [{ k: 'vehicleDue', label: 'Vehicle papers and services: days before' }, { k: 'licenceDue', label: 'Rider licences: days before' }] as const;

function Road({ o, save, off }: TopicProps) {
  const s = useSession();
  const toast = useToast();
  const warn = useGet<AlertRules>(s.can('shipments.view') ? '/alert-rules' : null), rules = warn.data;
  const { busy, error, run } = useSave();
  const [f, setF] = useState<Record<string, string>>({});
  const mayWarn = s.can('settings.manage');
  const change = async (body: object) => warn.set(await api('/alert-rules', { method: 'PATCH', body }));
  const now = (k: string) => f[k] ?? String(k === 'vehicleDue' || k === 'licenceDue' ? rules?.[k].days : o[k as (typeof NUMBERS)[number]['k']]);
  const field = (k: string) => ({ value: now(k), onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });
  const submit = () => run(async () => {
    const due = DUE.filter((d) => f[d.k] !== undefined), mine = NUMBERS.filter((n) => f[n.k] !== undefined);
    if (due.length) await change(Object.fromEntries(due.map((d) => [d.k, { days: Number(f[d.k]) }])));
    if (!mine.length) toast('Saved.');
    else if (!(await save(Object.fromEntries(mine.map((n) => [n.k, Number(f[n.k])]))))) return;
    setF({});
  });
  return (
    <>
      {error && <Notice>{error}</Notice>}
      {rules && <Switch checked={rules.shipmentLate.enabled} disabled={busy || !mayWarn} onChange={(enabled) => run(async () => { await change({ shipmentLate: { enabled } }); toast('Saved.'); })} label="Warn about late deliveries" help="A notification when a delivery is past its day." />}
      <Switch checked={o.tellArrivals} disabled={off} onChange={(tellArrivals) => save({ tellArrivals })} label="Tell the office when a rider arrives" help="At the door. Zones on the map have their own choice." />
      <Fold label="More">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy) void submit(); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            {NUMBERS.map((n) => <Input key={n.k} label={n.label} help={n.help} type="number" required min={n.min} max={n.max} disabled={off} {...field(n.k)} />)}
            {rules && DUE.map((d) => <Input key={d.k} label={d.label} type="number" required min={1} max={365} disabled={!mayWarn || !rules[d.k].enabled} help={rules[d.k].enabled ? 'How early you hear about it.' : 'Off under Notifications, Rules.'} {...field(d.k)} />)}
          </div>
          {(!off || mayWarn) && <Button type="submit" busy={busy} disabled={!Object.keys(f).some((k) => f[k] !== undefined)}>Save</Button>}
        </form>
      </Fold>
    </>
  );
}

function Help(p: TopicProps) {
  const { o, save, off } = p;
  return (
    <>
      <Switch checked={o.askAtlas} disabled={off} onChange={(askAtlas) => save({ askAtlas })} label="Ask Atlas" help="Ask about your deliveries and money in your own words, and let an AI read messages and voice notes. Off: nothing goes to an AI." />
      <OwnerMessages {...p} />
      <Switch checked={o.suggestRiders} disabled={off} onChange={(suggestRiders) => save({ suggestRiders })} label="Suggest who should carry it" help="By who is free and near. You always choose yourself." />
    </>
  );
}
