/** Which steps need two people to count the goods before anything moves. */
'use client';
import { useState } from 'react';
import { Notice, Panel, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { Branding, useSession } from '@/lib/session';

type Check = keyof Branding['checks'];
const CHECKS: { key: Check; setting: string; module: string; label: string; help: string }[] = [
  { key: 'production', setting: 'checkProduction', module: 'production', label: 'Recording production', help: 'Finished goods go into stock once two people count the same.' },
  { key: 'transferDispatch', setting: 'checkTransferDispatch', module: 'transfers', label: 'Transfers leaving', help: 'Goods leave a warehouse once two people count the same.' },
  { key: 'transferReceive', setting: 'checkTransferReceive', module: 'transfers', label: 'Transfers arriving', help: 'Goods go into stock at the other end once two people count the same.' },
  { key: 'shipmentLoading', setting: 'checkShipmentLoading', module: 'shipments', label: 'Loading shipments', help: 'A shipment is dispatched once two people count the same load.' },
];

export function HandoverChecks({ readOnly }: { readOnly: boolean }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [saving, setSaving] = useState<Check>();
  const set = (c: (typeof CHECKS)[number], on: boolean) => {
    setSaving(c.key);
    run(async () => {
      await api('/settings/organisation', { method: 'PATCH', body: { settings: { [c.setting]: on } } });
      await s.reloadBranding();
      toast(on ? `${c.label} now needs two counts.` : `${c.label} no longer needs two counts.`);
    }).then(() => setSaving(undefined));
  };
  const shown = CHECKS.filter((c) => s.moduleOn(c.module));
  return (
    <Panel title="Two people must count">
      <div className="space-y-5">
        <p className="text-sm text-muted">One person counts, then someone else counts without seeing the first figure. Give each of them a role that can start or check handovers.</p>
        {error && <Notice>{error}</Notice>}
        {!shown.length && <Notice tone="info">Switch on Production, Transfers or Shipments first.</Notice>}
        {shown.map((c) => <Switch key={c.key} label={c.label} help={c.help} checked={saving === c.key ? !s.branding.checks[c.key] : s.branding.checks[c.key]} disabled={readOnly || busy} onChange={(on) => set(c, on)} />)}
      </div>
    </Panel>
  );
}
