/** The days before today on a client's page, and their deliveries as an Excel file. Only for a client who signed in. */
'use client';
import { ChevronDown, Download } from 'lucide-react';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Button, Input, Notice, Skeleton } from '@/components/ui';
import { download } from '@/lib/api';
import { day, exactMoney } from '@/lib/format';
import { useSave } from '@/lib/records';
import { DeliveriesList } from './deliveries-list';
import type { ClientDelivery } from './types';

interface Day { day: string; all: number; delivered: number; failed: number; collected: number }

export function DaysBefore({ token, currency, zone, today }: { token: string; currency: string; zone: string; today: string }) {
  const { data, error } = useGet<{ from: string; data: Day[] }>(`/client-page/${token}/days`);
  const { busy, error: failed, run } = useSave();
  const [open, setOpen] = useState('');
  const [from, setFrom] = useState(''), [to, setTo] = useState(today);
  if (error) return <Notice>{error}</Notice>;
  if (!data) return <Skeleton className="h-40 w-full" />;
  const first = from || data.data.at(-1)?.day || today;
  return (
    <div className="space-y-4">
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (!busy) void run(() => download(`/client-page/${token}/file?from=${first}&to=${to}`)); }}>
        <div className="min-w-36 flex-1"><Input label="From" type="date" required min={data.from} max={to} value={first} onChange={(e) => setFrom(e.target.value)} /></div>
        <div className="min-w-36 flex-1"><Input label="To" type="date" required min={first} max={today} value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <Button type="submit" variant="secondary" busy={busy} icon={<Download aria-hidden className="h-4 w-4" />}>Excel file</Button>
      </form>
      {failed && <Notice>{failed}</Notice>}
      {!data.data.length && <p className="text-sm text-muted">Nothing in the last 90 days.</p>}
      <ul className="divide-y divide-line">
        {data.data.map((d) => (
          <li key={d.day}>
            <button type="button" aria-expanded={open === d.day} onClick={() => setOpen(open === d.day ? '' : d.day)} className="flex w-full items-center justify-between gap-3 py-3 text-left text-sm outline-none hover:bg-surface-2 focus-visible:bg-surface-2">
              <span><span className="block font-medium text-fg">{day(d.day)}</span><span className="block text-xs text-muted">{[`${d.delivered} delivered`, d.failed && `${d.failed} not delivered`, d.collected && `${exactMoney(d.collected, currency)} collected for you`].filter(Boolean).join(' · ')}</span></span>
              <ChevronDown aria-hidden className={`h-4 w-4 shrink-0 text-muted transition-transform ${open === d.day ? 'rotate-180' : ''}`} />
            </button>
            {open === d.day && <div className="pb-3 pl-3"><OneDay token={token} date={d.day} zone={zone} today={today} /></div>}
          </li>
        ))}
      </ul>
    </div>
  );
}
function OneDay({ token, date, zone, today }: { token: string; date: string; zone: string; today: string }) {
  const { data, error } = useGet<{ data: ClientDelivery[] }>(`/client-page/${token}/days/${date}`);
  return error ? <Notice>{error}</Notice> : data ? <DeliveriesList token={token} rows={data.data} zone={zone} today={today} /> : <Skeleton className="h-16 w-full" />;
}
