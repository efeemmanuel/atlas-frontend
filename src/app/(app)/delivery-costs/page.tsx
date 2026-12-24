/** Delivery costs: what deliveries cost in a period, by branch, vehicle, driver and so on. Costs are entered on each shipment. */
'use client';
import { Coins, Plus, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ExportButton } from '@/components/exports/export-button';
import { ChartPanel, RankBars } from '@/components/charts';
import { Period, PeriodPicker, periodFor } from '@/components/period';
import { Button, EmptyState, FormDialog, Input, Notice, PageHeader, Panel, Skeleton, StatCard, Tabs, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { exactMoney, money, num } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

const GROUPS = { type: 'Cost type', branch: 'Branch', vehicle: 'Vehicle', driver: 'Driver', provider: 'Transport company', month: 'Month' };
type Group = keyof typeof GROUPS;
interface Report { currency: string; total: number; data: { key: string | null; label: string; total: number; shipments: number; unitsDelivered: number; costPerUnit: number | null }[] }

const monthName = (key: string) => new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${key}-01T00:00:00Z`));

export default function DeliveryCostsPage() {
  const s = useSession();
  const [period, setPeriod] = useState<Period>(() => periodFor('30'));
  const [by, setBy] = useState<Group>('type');
  const [adding, setAdding] = useState(false);
  const [got, setGot] = useState<{ query: string; report?: Report; error: string }>();
  const query = new URLSearchParams({ groupBy: by, ...(period.from && { from: period.from }), ...(period.to && { to: period.to }) }).toString();
  useEffect(() => {
    let current = true;
    api<Report>(`/delivery-costs/report?${query}`).then((report) => current && setGot({ query, report, error: '' }), (e) => current && setGot({ query, error: e.message }));
    return () => {
      current = false;
    };
  }, [query]);
  const now = got?.query === query ? got : undefined;
  const r = now?.report;
  const rows = r && (by === 'month' ? r.data.toSorted((a, b) => String(a.key).localeCompare(String(b.key))).map((x) => ({ ...x, label: monthName(String(x.key)) })) : r.data);
  const top = r?.data[0];

  return (
    <div>
      <PageHeader title="Delivery costs" subtitle="What deliveries cost. Add costs on each shipment's page." actions={<><PeriodPicker value={period} onChange={setPeriod} /><ExportButton list="delivery-costs" filters={{ groupBy: by, from: period.from, to: period.to }} />{s.can('costs.types') && <Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setAdding(true)}>Cost type</Button>}</>} />
      {now?.error && <div className="mb-4"><Notice>{now.error}</Notice></div>}
      <div className="mb-4"><Tabs value={by} onChange={setBy} items={Object.entries(GROUPS).map(([value, label]) => ({ value: value as Group, label }))} /></div>
      {!now && <Skeleton className="h-64 w-full" />}
      {r && rows && !rows.length && <Panel><EmptyState title="No costs in this period">Choose another period, or add costs on a shipment&apos;s page.</EmptyState></Panel>}
      {r && rows && !!rows.length && top && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard label="Total cost" value={money(r.total, r.currency)} icon={<Coins />} />
            {by !== 'month' && <StatCard label={`Highest ${GROUPS[by].toLowerCase()}`} value={money(top.total, r.currency)} hint={top.label} icon={<Truck />} />}
          </div>
          <ChartPanel title={`Cost by ${by === 'type' ? 'type' : GROUPS[by].toLowerCase()}`} table={{ headers: [GROUPS[by], 'Cost', 'Shipments', 'Units delivered', 'Cost per unit'], rows: rows.map((x) => [x.label, exactMoney(x.total, r.currency), num(x.shipments), num(x.unitsDelivered), x.costPerUnit == null ? '—' : exactMoney(x.costPerUnit, r.currency)]) }}>
            <RankBars format={(n) => money(n, r.currency)} rows={rows.map((x) => ({ name: x.label, value: x.total, note: `${num(x.shipments)} ${x.shipments === 1 ? 'shipment' : 'shipments'}${x.costPerUnit == null ? '' : ` · ${exactMoney(x.costPerUnit, r.currency)} per unit delivered`}` }))} />
          </ChartPanel>
        </div>
      )}
      {adding && <AddType onClose={() => setAdding(false)} />}
    </div>
  );
}

function AddType({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const { busy, error, run } = useSave();
  const [name, setName] = useState('');
  const save = () =>
    run(async () => {
      const t = await api('/cost-types', { method: 'POST', body: { name } });
      toast(`${t.name} can now be chosen when adding a cost.`);
      onClose();
    });
  return (
    <FormDialog title="Add a cost type" submitLabel="Add type" onClose={onClose} onSubmit={save} busy={busy} error={error}>
      <p className="text-sm text-muted">Something you pay for on deliveries, such as fuel or tolls. It can&apos;t be renamed or removed here later.</p>
      <Input label="Name" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
    </FormDialog>
  );
}
