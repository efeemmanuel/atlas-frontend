/** Settings, Trips: what is checked before a vehicle leaves, waiting at customers, fuel and the way back. And, under Business, the owners' evening summary. */
'use client';
import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { FEE_FROM, FeeFrom } from '@/components/cash/types';
import { Button, Checkbox, Input, Notice, Panel, Select, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';
import { Organisation } from './types';

export function TripRulesForm({ org, readOnly }: { org: Organisation; readOnly: boolean }) {
  const toast = useToast();
  const s = useSession();
  const costs = s.moduleOn('costs');
  const { busy, error, run } = useSave();
  const o = org.settings;
  const start = { feeFrom: o.feeFrom ?? 'client', safetyCheck: o.safetyCheck ?? false, safetyItems: o.safetyItems ?? [], sealTrucks: o.sealTrucks ?? false, countTwice: o.countTwice ?? false, borderPapers: o.borderPapers ?? [], freeWaitMinutes: String(o.freeWaitMinutes ?? 60), waitPrice: String(o.waitPrice ?? 0), fuelExtraPercent: String(o.fuelExtraPercent ?? 25), returnKm: String(o.returnKm ?? 50) };
  const [saved, setSaved] = useState(start);
  const [f, setF] = useState(start);
  const item = (i: number, change: object) => setF({ ...f, safetyItems: f.safetyItems.map((x, n) => (n === i ? { ...x, ...change } : x)) });
  const save = () =>
    run(async () => {
      await api('/settings/organisation', { method: 'PATCH', body: { settings: { ...f, freeWaitMinutes: Number(f.freeWaitMinutes), waitPrice: Number(f.waitPrice), fuelExtraPercent: Number(f.fuelExtraPercent), returnKm: Number(f.returnKm) } } });
      setSaved(f);
      toast('Trip settings saved.');
    });
  return (
    <Panel>
      <form onSubmit={(e) => { e.preventDefault(); if (!busy) save(); }}>
        <fieldset disabled={readOnly} className="min-w-0 space-y-5">
          {error && <Notice>{error}</Notice>}
          <Switch checked={f.safetyCheck} onChange={(v) => setF({ ...f, safetyCheck: v })} label="Safety check before leaving" help="The driver does it on their link. A vehicle that fails stays, until it is put right or somebody with the permission lets it go." />
          {f.safetyCheck && (
            <div role="group" aria-label="What is checked" className="space-y-2">
              <p className="text-sm font-medium text-fg">What is checked</p>
              {f.safetyItems.map((x, i) => (
                <div key={i} className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <div className="min-w-0 flex-1 basis-48"><Input aria-label={`Point ${i + 1}`} required minLength={2} maxLength={60} value={x.name} onChange={(e) => item(i, { name: e.target.value })} /></div>
                  <Checkbox label="Must be right" checked={x.must} onChange={(e) => item(i, { must: e.target.checked })} />
                  {!readOnly && <Button size="sm" variant="ghost" aria-label={`Remove ${x.name || `point ${i + 1}`}`} disabled={f.safetyItems.length < 2} icon={<X className="h-4 w-4" />} onClick={() => setF({ ...f, safetyItems: f.safetyItems.filter((_, n) => n !== i) })} />}
                </div>
              ))}
              {!readOnly && f.safetyItems.length < 20 && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setF({ ...f, safetyItems: [...f.safetyItems, { name: '', must: true }] })}>Add a point</Button>}
            </div>
          )}
          <Switch checked={f.sealTrucks} onChange={(v) => setF({ ...f, sealTrucks: v })} label="Seal the doors" help="The number and a photo when it leaves. Whoever receives the goods reads the number, without being told what it should be. If it is another one or broken, the owners are told." />
          {s.moduleOn('waybills') && (
            <>
              <Switch checked={f.countTwice} onChange={(v) => setF({ ...f, countTwice: v })} label="Two people count the load" help="Neither sees the other's number. It leaves when both are the same, and is counted again when it comes off." />
              <div role="group" aria-label="Border papers" className="space-y-2">
                <p className="text-sm font-medium text-fg">Papers for a load across the border</p>
                {f.borderPapers.map((name, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="min-w-0 flex-1"><Input aria-label={`Border paper ${i + 1}`} required minLength={2} maxLength={80} value={name} onChange={(e) => setF({ ...f, borderPapers: f.borderPapers.map((x, n) => (n === i ? e.target.value : x)) })} /></div>
                    {!readOnly && <Button size="sm" variant="ghost" aria-label={`Remove ${name || `paper ${i + 1}`}`} icon={<X className="h-4 w-4" />} onClick={() => setF({ ...f, borderPapers: f.borderPapers.filter((_, n) => n !== i) })} />}
                  </div>
                ))}
                {!readOnly && f.borderPapers.length < 20 && <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setF({ ...f, borderPapers: [...f.borderPapers, ''] })}>Add a paper</Button>}
              </div>
            </>
          )}
          <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
            <Select label="Who usually pays for a delivery" help="A new delivery starts with this. It can be changed on each one." value={f.feeFrom} onChange={(e) => setF({ ...f, feeFrom: e.target.value as FeeFrom })}>
              {Object.entries(FEE_FROM).filter(([k]) => s.moduleOn('cash') || k === f.feeFrom || !['receiver', 'goods'].includes(k)).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
            <Input label="Waiting at a customer is free for (minutes)" type="number" required min={0} max={1440} value={f.freeWaitMinutes} onChange={(e) => setF({ ...f, freeWaitMinutes: e.target.value })} />
            <Input label={`After that, an hour costs (${org.currency})`} type="number" required min={0} step="0.01" value={f.waitPrice} onChange={(e) => setF({ ...f, waitPrice: e.target.value })} help="Atlas suggests the amount on the shipment and somebody accepts it. 0 turns it off." />
            {costs && <Input label="Say so when fuel is over by (%)" type="number" required min={5} max={200} value={f.fuelExtraPercent} onChange={(e) => setF({ ...f, fuelExtraPercent: e.target.value })} help="More litres than the distance needs." />}
            <Input label="Look for a load back within (km)" type="number" required min={1} max={500} value={f.returnKm} onChange={(e) => setF({ ...f, returnKm: e.target.value })} help="Of where the vehicle unloads." />
          </div>
          {!readOnly && <div className="flex justify-end"><Button type="submit" busy={busy} disabled={JSON.stringify(f) === JSON.stringify(saved)}>Save</Button></div>}
        </fieldset>
      </form>
    </Panel>
  );
}

export function EveningSummary({ org, readOnly }: { org: Organisation; readOnly: boolean }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [f, setF] = useState({ eveningSummary: org.settings.eveningSummary ?? false, eveningAt: org.settings.eveningAt ?? 19 });
  const save = (next: typeof f) =>
    run(async () => {
      await api('/settings/organisation', { method: 'PATCH', body: { settings: next } });
      setF(next);
      toast(next.eveningSummary ? `The owners get it every evening from ${next.eveningAt}:00.` : 'Evening summary switched off.');
    });
  return (
    <Panel>
      <div className="space-y-4">
        {error && <Notice>{error}</Notice>}
        <Switch checked={f.eveningSummary} disabled={readOnly || busy} onChange={(v) => save({ ...f, eveningSummary: v })} label="Evening summary for the owners" help="What went out, what is late or missing, and what waits for a decision. In the app and by email. Nothing is sent on a day without anything to tell." />
        {f.eveningSummary && <div className="sm:w-60"><Select label="From" disabled={readOnly || busy} value={String(f.eveningAt)} onChange={(e) => save({ ...f, eveningAt: Number(e.target.value) })}>{Array.from({ length: 9 }, (_, i) => i + 15).map((h) => <option key={h} value={h}>{h}:00</option>)}</Select></div>}
      </div>
    </Panel>
  );
}
