/** Which things raise a notification, and how early. Rules of modules that are off are left out. */
'use client';
import { useEffect, useState } from 'react';
import { FormDrawer, Input, Notice, Skeleton, Switch, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

type Rules = Record<string, Record<string, boolean | number>>;
interface Field { key: string; label: string; max?: number }
const RULES: { key: string; module: string; label: string; help: string; fields?: Field[] }[] = [
  { key: 'newSale', module: 'orders', label: 'Every sale', help: 'An order is confirmed in any branch. Told to the people who run the business, and to roles with "Hear about every sale".' },
  { key: 'lowStock', module: 'inventory', label: 'Low stock', help: 'A product falls to its reorder level or below.' },
  { key: 'expiryRisk', module: 'inventory', label: 'Batches about to expire', help: 'Stock on hand has expired or soon will.', fields: [{ key: 'days', label: 'Days before expiry', max: 365 }] },
  { key: 'unusualAdjustment', module: 'inventory', label: 'Unusual stock adjustments', help: 'An adjustment reaches either size below.', fields: [{ key: 'units', label: 'Units' }, { key: 'percent', label: '% of the stock there', max: 100 }] },
  { key: 'deliveryShortage', module: 'shipments', label: 'Short deliveries', help: 'A customer receives less than was loaded.' },
  { key: 'shipmentLate', module: 'shipments', label: 'Late shipments', help: 'A shipment is past its delivery date.' },
  { key: 'vehicleDue', module: 'fleet', label: 'Vehicle services and documents', help: 'A service or document is due soon.', fields: [{ key: 'days', label: 'Days before', max: 365 }, { key: 'km', label: 'Or km before' }] },
  { key: 'licenceDue', module: 'fleet', label: 'Driver licences', help: 'A licence has expired or soon will.', fields: [{ key: 'days', label: 'Days before expiry', max: 365 }] },
];

export function RulesForm({ onClose }: { onClose: () => void }) {
  const s = useSession();
  const toast = useToast();
  const { busy, error, setError, run } = useSave();
  const [saved, setSaved] = useState<Rules>();
  const [rules, setRules] = useState<Rules>();
  useEffect(() => {
    api<Rules>('/alert-rules').then((r) => { setSaved(r); setRules(r); }, (e) => setError(e.message));
  }, [setError]);
  const shown = RULES.filter((r) => s.moduleOn(r.module));
  const readOnly = !s.can('alerts.configure');
  const set = (rule: string, changes: Rules[string]) => setRules((r) => r && { ...r, [rule]: { ...r[rule], ...changes } });
  const save = () =>
    run(async () => {
      await api('/alert-rules', { method: 'PATCH', body: Object.fromEntries(shown.map((r) => [r.key, Object.fromEntries(Object.entries(rules![r.key]).map(([k, v]) => [k, k === 'enabled' ? v : Number(v)]))])) });
      toast('Rules saved.');
      onClose();
    });
  return (
    <FormDrawer title="Notification rules" onClose={onClose} onSubmit={save} busy={busy} error={error} readOnly={readOnly || !rules} dirty={JSON.stringify(rules) !== JSON.stringify(saved)}>
      <p className="text-sm text-muted">Atlas checks every hour, and stock as soon as it moves.</p>
      {!rules && !error && <Skeleton className="h-40 w-full" />}
      {!shown.length && <Notice tone="info">None of the features this business has raises notifications.</Notice>}
      {rules && shown.map((r) => (
        <section key={r.key} className="space-y-3 border-t border-line pt-4">
          <Switch label={r.label} help={r.help} disabled={readOnly} checked={!!rules[r.key].enabled} onChange={(enabled) => set(r.key, { enabled })} />
          {!!rules[r.key].enabled && r.fields && (
            <div className="grid grid-cols-2 gap-3">
              {r.fields.map((f) => <Input key={f.key} label={f.label} aria-label={`${r.label}: ${f.label}`} type="number" required min={1} max={f.max} step={1} value={String(rules[r.key][f.key])} onChange={(e) => set(r.key, { [f.key]: e.target.value as unknown as number })} />)}
            </div>
          )}
        </section>
      ))}
    </FormDrawer>
  );
}
