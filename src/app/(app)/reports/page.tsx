/** Reports: tables to read here or download for Excel. The file holds the same rows as the screen. */
'use client';
import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Period, PeriodPicker, periodFor } from '@/components/period';
import { Button, DataTable, EmptyState, Notice, PageHeader, Pager, Panel, Segmented, Tabs } from '@/components/ui';
import { api, download } from '@/lib/api';
import { day, num } from '@/lib/format';
import { useSave } from '@/lib/records';
import { useSession } from '@/lib/session';

type Name = 'on-time' | 'deliveries';
type Row = Record<string, string | number | null>;
interface Report { columns: string[]; rows: Row[] }

const REPORTS: { value: Name; label: string; about: string }[] = [
  { value: 'on-time', label: 'On-time delivery', about: 'Deliveries made that had a promised date.' },
  { value: 'deliveries', label: 'Deliveries by day', about: 'Delivered and failed deliveries, by branch and day.' },
];
const GROUPS = { branch: 'Branch', driver: 'Rider', provider: 'Outside rider' };
const HEADERS: Record<string, string> = {
  name: 'Name', delivered: 'Delivered', on_time: 'On time', late: 'Late', rate_percent: 'On time %', day: 'Day', branch: 'Branch', failed: 'Failed',
};
const PAGE = 50;

export default function ReportsPage() {
  const s = useSession();
  const [name, setName] = useState<Name>('on-time');
  const [group, setGroup] = useState<keyof typeof GROUPS>(s.branches.length > 1 ? 'branch' : 'driver');
  const [period, setPeriod] = useState<Period>(() => periodFor('30'));
  const [at, setAt] = useState({ of: '', page: 1 });
  const [got, setGot] = useState<{ url: string; report?: Report; error: string }>();
  const { busy, error, run } = useSave();
  const [format, setFormat] = useState('');

  const report = REPORTS.find((r) => r.value === name)!;
  const params = new URLSearchParams({ ...(s.branchId && { branchId: s.branchId }), ...(period.from && { from: period.from }), ...(period.to && { to: period.to }) });
  const url = `/reports/${name}?${params}`;
  useEffect(() => {
    let current = true;
    api<Report>(url).then((r) => current && setGot({ url, report: r, error: '' }), (e) => current && setGot({ url, error: e.message }));
    return () => {
      current = false;
    };
  }, [url]);

  const now = got?.url === url ? got : undefined;
  const rows = now?.report?.rows.filter((r) => name !== 'on-time' || r.group === group);
  const columns = now?.report?.columns.filter((c) => c !== 'group' && (c !== 'branch' || s.branches.length > 1)) ?? [];
  const view = url + group;
  const page = at.of === view ? at.page : 1;
  const save = (f: 'csv' | 'xlsx') => {
    setFormat(f);
    run(() => download(`${url}&format=${f}`));
  };
  const show = (c: string, v: Row[string]) => (v == null ? '—' : c === 'day' ? day(String(v)) : typeof v === 'number' ? `${num(v)}${c === 'rate_percent' ? '%' : ''}` : v);

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Read them here, or download them for Excel"
        actions={s.can('reports.export') && (
          <>
            <Button variant="secondary" disabled={busy || !rows} busy={busy && format === 'csv'} icon={<Download className="h-4 w-4" />} onClick={() => save('csv')}>CSV</Button>
            <Button disabled={busy || !rows} busy={busy && format === 'xlsx'} icon={<Download className="h-4 w-4" />} onClick={() => save('xlsx')}>Excel</Button>
          </>
        )}
      />
      {(now?.error || error) && <div className="mb-4"><Notice>{now?.error || error}</Notice></div>}
        <Panel pad={false}>
          <div className="px-4 pt-2"><Tabs value={name} onChange={setName} items={REPORTS} /></div>
          <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
            <PeriodPicker value={period} onChange={setPeriod} />
            {name === 'on-time' && <Segmented label="Group by" value={group} onChange={setGroup} items={Object.entries(GROUPS).filter(([k]) => k !== 'branch' || s.branches.length > 1).map(([value, label]) => ({ value: value as keyof typeof GROUPS, label }))} />}
            <p className="text-sm text-muted">{report.about}</p>
          </div>
          <DataTable
            rows={rows?.slice((page - 1) * PAGE, page * PAGE)}
            loading={!now}
            rowKey={(r) => columns.slice(0, 3).map((c) => r[c]).join('|')}
            columns={columns.map((c, i) => {
              const number = rows?.some((r) => typeof r[c] === 'number');
              return { key: c, header: c === 'name' ? GROUPS[group] : (HEADERS[c] ?? c), align: number ? ('right' as const) : undefined, cell: (r: Row) => (i ? show(c, r[c]) : <span className="font-medium">{show(c, r[c])}</span>) };
            })}
            empty={<EmptyState title="Nothing to report">No deliveries in this period. Try a longer one.</EmptyState>}
          />
          <Pager page={page} limit={PAGE} total={rows?.length ?? 0} onChange={(p) => setAt({ of: view, page: p })} />
        </Panel>
    </div>
  );
}
