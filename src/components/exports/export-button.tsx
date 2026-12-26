/** Saves a list as Excel or CSV, with the filters now on it. Shows nothing to people who may not. */
'use client';
import { ChevronDown, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useState } from 'react';
import { Button, Menu, MenuItem, useToast } from '@/components/ui';
import { download } from '@/lib/api';
import { useSession } from '@/lib/session';

/** Each list the API can save, and the area whose "save to a file" permission it needs. */
const AREAS = {
  customers: 'partners', shipments: 'shipments', drivers: 'drivers', vehicles: 'vehicles', employees: 'employees', invoices: 'invoices', cash: 'cash', routes: 'shipments',
};

export function ExportButton({ list, filters, count, label }: { list: keyof typeof AREAS; label?: string; filters?: Record<string, string | undefined>; count?: number }) {
  const s = useSession();
  if (!s.can(`${AREAS[list]}.export`)) return null;
  return <ExportMenu path={`/exports/${list}`} filters={filters} count={count} label={label} />;
}

const chosen = (filters: Record<string, string | undefined> = {}) => Object.fromEntries(Object.entries(filters).filter((e): e is [string, string] => !!e[1]));

/** The menu itself, for screens that decide by themselves who may use it. The Atlas team's screens use it too, so no useSession() in here. */
export function ExportMenu({ path, filters, count, label = 'Export' }: { path: string; label?: string; filters?: Record<string, string | undefined>; count?: number }) {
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
    </Menu>
  );
}
