/**
 * Calendar under Tasks on the dashboard: a month at a glance.
 * Dots mark tasks due (brand) and expected deliveries (info); pick a day to list them.
 */
'use client';
import { ChevronLeft, ChevronRight, CircleCheck, Truck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Panel } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

interface Item { id: string; date: string; kind: 'task' | 'delivery'; title: string; note: string; href?: string; done?: boolean }

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const WEEK = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export function CalendarPanel() {
  const s = useSession();
  const todayIso = iso(new Date());
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [picked, setPicked] = useState(todayIso);
  const [items, setItems] = useState<Item[]>([]);
  const seesShipments = s.moduleOn('shipments') && s.can('shipments.view');

  const days = useMemo(() => {
    const first = new Date(month);
    const lead = (first.getDay() + 6) % 7; // weeks start on Monday
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - lead);
    return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [month]);
  const from = iso(days[0]);
  const to = iso(days[41]);

  useEffect(() => {
    let live = true;
    const branch = s.branchId ? `&branchId=${s.branchId}` : '';
    Promise.all([
      api<{ data: { id: string; number: string; title: string; dueDate: string; status: string; assigneeName: string | null }[] }>(`/tasks?dueFrom=${from}&dueTo=${to}&limit=200&sort=due${branch}`).catch(() => ({ data: [] })),
      seesShipments
        ? api<{ data: { id: string; number: string; receiverName: string | null; expectedDeliveryTo: string | null; status: string }[] }>(`/shipments?statuses=assigned,ready,dispatched,in_transit,delivery_failed&sort=delivery&limit=200${branch}`).catch(() => ({ data: [] }))
        : Promise.resolve({ data: [] }),
    ]).then(([t, sh]) => {
      if (!live) return;
      setItems([
        ...t.data.map((x) => ({ id: x.id, date: x.dueDate, kind: 'task' as const, title: x.title, note: `${x.number}${x.assigneeName ? ` · ${x.assigneeName}` : ''}`, done: x.status === 'done' })),
        ...sh.data.filter((x) => x.expectedDeliveryTo && x.expectedDeliveryTo >= from && x.expectedDeliveryTo <= to).map((x) => ({ id: x.id, date: x.expectedDeliveryTo!, kind: 'delivery' as const, title: `${x.number} due`, note: x.receiverName ?? 'Delivery', href: `/shipments/${x.id}` })),
      ]);
    });
    return () => {
      live = false;
    };
  }, [from, to, s.branchId, seesShipments]);

  const byDay = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const i of items) m.set(i.date, [...(m.get(i.date) ?? []), i]);
    return m;
  }, [items]);
  const list = byDay.get(picked) ?? [];
  const move = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const pickedLabel = new Date(`${picked}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <Panel
      title={month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
      action={
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setPicked(todayIso); }} className="rounded-ctl px-2 py-1 text-xs font-medium text-muted hover:bg-surface-2 hover:text-fg">Today</button>
          <button type="button" aria-label="Previous month" onClick={() => move(-1)} className="rounded-ctl p-1.5 text-muted hover:bg-surface-2 hover:text-fg"><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" aria-label="Next month" onClick={() => move(1)} className="rounded-ctl p-1.5 text-muted hover:bg-surface-2 hover:text-fg"><ChevronRight className="h-4 w-4" /></button>
        </div>
      }
    >
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEK.map((w) => <span key={w} className="pb-1 text-[11px] font-medium text-muted">{w}</span>)}
        {days.map((d) => {
          const key = iso(d);
          const inMonth = d.getMonth() === month.getMonth();
          const on = key === picked;
          const dayItems = byDay.get(key) ?? [];
          return (
            <button
              type="button"
              key={key}
              onClick={() => setPicked(key)}
              aria-label={`${d.toDateString()}${dayItems.length ? `, ${dayItems.length} item${dayItems.length > 1 ? 's' : ''}` : ''}`}
              aria-pressed={on}
              className={`relative flex aspect-square flex-col items-center justify-center rounded-ctl text-sm tabular-nums transition ${on ? 'bg-fg font-semibold text-bg' : key === todayIso ? 'bg-brand-soft font-semibold text-fg' : inMonth ? 'text-fg hover:bg-surface-2' : 'text-muted/50 hover:bg-surface-2'}`}
            >
              {d.getDate()}
              {dayItems.length > 0 && (
                <span className="absolute bottom-1 flex gap-0.5">
                  {dayItems.some((i) => i.kind === 'task') && <span className={`h-1 w-1 rounded-full ${on ? 'bg-bg' : 'bg-brand'}`} />}
                  {dayItems.some((i) => i.kind === 'delivery') && <span className={`h-1 w-1 rounded-full ${on ? 'bg-bg' : 'bg-info'}`} />}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-4 border-t border-line pt-3">
        <p className="mb-2 text-xs font-semibold text-fg">{pickedLabel}</p>
        {list.length === 0 ? (
          <p className="text-xs text-muted">Nothing due this day.</p>
        ) : (
          <ul className="space-y-1.5">
            {list.map((i) => {
              const inner = (
                <>
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${i.kind === 'task' ? 'bg-brand-soft text-brand' : 'bg-info/12 text-info'}`}>{i.kind === 'task' ? <CircleCheck className="h-3.5 w-3.5" /> : <Truck className="h-3.5 w-3.5" />}</span>
                  <span className="min-w-0"><span className={`block truncate text-sm font-medium ${i.done ? 'text-muted line-through' : 'text-fg'}`}>{i.title}</span><span className="block truncate text-xs text-muted">{i.note}</span></span>
                </>
              );
              return <li key={`${i.kind}${i.id}`}>{i.href ? <Link href={i.href} className="flex items-center gap-2.5 rounded-ctl p-1.5 hover:bg-surface-2">{inner}</Link> : <div className="flex items-center gap-2.5 p-1.5">{inner}</div>}</li>;
            })}
          </ul>
        )}
        <p className="mt-3 flex gap-3 text-[11px] text-muted"><span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-brand" />Tasks due</span>{seesShipments && <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-info" />Deliveries due</span>}</p>
      </div>
    </Panel>
  );
}
