/** Saves a list as Excel or CSV, with the filters now on it. Shows nothing to people who may not. */
'use client';
import { CalendarClock, ChevronDown, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useState } from 'react';
import { Button, Menu, MenuItem, useToast } from '@/components/ui';
import { download } from '@/lib/api';
import { useSession } from '@/lib/session';
import { ScheduleForm } from './schedule';

/** Each list the API can save, and the area whose "save to a file" permission it needs. */
const AREAS = {
  products: 'products', customers: 'partners', suppliers: 'partners', locations: 'locations', orders: 'orders', shipments: 'shipments', transfers: 'transfers',
  stock: 'inventory', 'goods-receipts': 'inventory', drivers: 'drivers', vehicles: 'vehicles', employees: 'employees', 'delivery-costs': 'costs', invoices: 'invoices', hires: 'hires', cash: 'cash', routes: 'shipments', plans: 'processes', 'process-counts': 'processes', analytics: 'analytics', 'analytics-list': 'analytics', 'analytics-trips': 'analytics', 'analytics-processes': 'analytics',
};

export function ExportButton({ list, filters, count, label }: { list: keyof typeof AREAS; label?: string; filters?: Record<string, string | undefined>; count?: number }) {
  const s = useSession();
  const [scheduling, setScheduling] = useState(false);
  if (!s.can(`${AREAS[list]}.export`)) return null;
  const name = label ?? list.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
  return (
    <>
      {scheduling && <ScheduleForm list={list} title={`${name}, ${new Date().toLocaleDateString('en-GB', { weekday: 'long' })}s`} filters={chosen(filters)} onClose={() => setScheduling(false)} />}
      <ExportMenu path={`/exports/${list}`} filters={filters} count={count} label={label} onSchedule={s.moduleOn('reports') && s.can('reports.schedule') ? () => setScheduling(true) : undefined} />
    </>
  );
}

const chosen = (filters: Record<string, string | undefined> = {}) => Object.fromEntries(Object.entries(filters).filter((e): e is [string, string] => !!e[1]));

/** The menu itself, for screens that decide by themselves who may use it. The Atlas team's screens use it too, so no useSession() in here. */
export function ExportMenu({ path, filters, count, label = 'Export', onSchedule }: { path: string; onSchedule?: () => void; label?: string; filters?: Record<string, string | undefined>; count?: number }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const save = async (format: 'xlsx' | 'csv') => {
    setBusy(true);
    try {
      await download(`${path}?${new URLSearchParams({ ...chosen(filters), format })}`);
      toast('Saved to your downloads.');
    } catch (e) {
      toast((e as Error).message, 'bad');
    }
    setBusy(false);
  };
  const lines = count == null ? '' : `, ${count === 1 ? '1 line' : `${count.toLocaleString('en-NG')} lines`}`;
  return (
    <Menu trigger={() => <Button variant="secondary" busy={busy} icon={<Download className="h-4 w-4" />}>{label} <ChevronDown className="h-4 w-4" /></Button>}>
      <MenuItem icon={<FileSpreadsheet />} onClick={() => save('xlsx')}>Excel{lines}</MenuItem>
      <MenuItem icon={<FileText />} onClick={() => save('csv')}>CSV{lines}</MenuItem>
      {onSchedule && <MenuItem icon={<CalendarClock />} onClick={onSchedule}>Send it regularly…</MenuItem>}
    </Menu>
  );
}
