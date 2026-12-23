/** How a delivery is proved, and how long delivery links work. */
'use client';
import { useState } from 'react';
import { Button, Input, Notice, Panel, Select, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { Organisation } from './types';

export function DeliveryRules({ org, readOnly }: { org: Organisation; readOnly: boolean }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const start = { proofOfDeliveryRequired: org.settings.proofOfDeliveryRequired, proofMethod: org.settings.proofMethod as string, deliveryLinkHours: String(org.settings.deliveryLinkHours) };
  const [saved, setSaved] = useState(start);
  const [f, setF] = useState(start);
  const save = () =>
    run(async () => {
      await api('/settings/organisation', { method: 'PATCH', body: { settings: { ...f, deliveryLinkHours: Number(f.deliveryLinkHours) } } });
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
            <Select label="How they confirm" disabled={!f.proofOfDeliveryRequired} value={f.proofMethod} onChange={(e) => setF({ ...f, proofMethod: e.target.value })} help="Codes go by SMS to the receiver's phone">
              <option value="code">Code</option>
              <option value="signature">Name and signature</option>
              <option value="both">Code and signature</option>
            </Select>
            <Input label="Delivery links work for (hours)" type="number" required min={1} max={720} value={f.deliveryLinkHours} onChange={(e) => setF({ ...f, deliveryLinkHours: e.target.value })} help="Applies to new links" />
          </div>
          {!readOnly && <div className="flex justify-end"><Button type="submit" busy={busy} disabled={JSON.stringify(f) === JSON.stringify(saved)}>Save</Button></div>}
        </fieldset>
      </form>
    </Panel>
  );
}
