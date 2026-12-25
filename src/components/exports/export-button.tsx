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
  stock: 'inventory', 'goods-receipts': 'inventory', drivers: 'drivers', vehicles: 'vehicles', employees: 'employees', 'delivery-costs': 'costs', invoices: 'invoices', routes: 'shipments', plans: 'processes', 'process-counts': 'processes', analytics: 'analytics', 'analytics-list': 'analytics', 'analytics-trips': 'analytics', 'analytics-processes': 'analytics',
};

export function ExportButton({ list, filters, count, label }: { list: keyof typeof AREAS; label?: string; filters?: Record<string, string | undefined>; count?: number }) {
  const s = useSession();
  return s.can(`${AREAS[list]}.export`) ? <ExportMenu path={`/exports/${list}`} filters={filters} count={count} label={label} /> : null;
}

/** The menu itself, for screens that decide by themselves who may use it. */
export function ExportMenu({ path, filters = {}, count, label = 'Export' }: { path: string; label?: string; filters?: Record<string, string | undefined>; count?: number }) {
  const toast = useToast();
  const s = useSession();
  const [busy, setBusy] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const list = path.replace(/^\/exports\//, '');
  const canSchedule = s.moduleOn('reports') && s.can('reports.schedule');
  const save = async (format: 'xlsx' | 'csv') => {
    setBusy(true);
    try {
      const used = Object.fromEntries(Object.entries(filters).filter((e): e is [string, string] => !!e[1]));
      await download(`${path}?${new URLSearchParams({ ...used, format })}`);
      toast('Saved to your downloads.');
    } catch (e) {
      toast((e as Error).message, 'bad');
    }
    setBusy(false);
  };
  const lines = count == null ? '' : `, ${count === 1 ? '1 line' : `${count.toLocaleString('en-NG')} lines`}`;
  const used = Object.fromEntries(Object.entries(filters).filter((e): e is [string, string] => !!e[1]));
  return (
    <>
    {scheduling && <ScheduleForm list={list} title={`${label === 'Export' ? list.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()) : label}, ${new Date().toLocaleDateString('en-GB', { weekday: 'long' })}s`} filters={used} onClose={() => setScheduling(false)} />}
    <Menu trigger={() => <Button variant="secondary" busy={busy} icon={<Download className="h-4 w-4" />}>{label} <ChevronDown className="h-4 w-4" /></Button>}>
      <MenuItem icon={<FileSpreadsheet />} onClick={() => save('xlsx')}>Excel{lines}</MenuItem>
      <MenuItem icon={<FileText />} onClick={() => save('csv')}>CSV{lines}</MenuItem>
      {canSchedule && <MenuItem icon={<CalendarClock />} onClick={() => setScheduling(true)}>Send it regularly…</MenuItem>}
    </Menu>
    </>
  );
}
