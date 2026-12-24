/** Who is away when: one line per person, one column per day. Dashed = still waiting for a decision. */
'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Button, EmptyState, ListSelect, Notice, Panel, Segmented, Skeleton } from '@/components/ui';
import { todayIn } from '@/lib/format';
import { span } from './bits';
import { Department, LeaveRow } from './types';
import { useWorkplace } from './workplace';

const utc = (d: string) => new Date(`${d}T00:00:00Z`);
const plus = (d: string, n: number) => new Date(+utc(d) + n * 86_400_000).toISOString().slice(0, 10);
const weekday = (d: string) => utc(d).getUTCDay();
const label = (d: string, o: Intl.DateTimeFormatOptions) => utc(d).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });

export function LeaveCalendar({ departments, departmentId, onDepartment }: { departments: Department[]; departmentId: string; onDepartment: (id: string) => void }) {
  const w = useWorkplace();
  const [today] = useState(() => todayIn(w.timezone));
  // A phone has room for a week, not a month.
  const [size, setSize] = useState<'month' | 'week'>(() => (window.innerWidth < 768 ? 'week' : 'month'));
  const [at, setAt] = useState(today);
  const from = size === 'month' ? `${at.slice(0, 7)}-01` : plus(at, -((weekday(at) + 6) % 7));
  const to = size === 'month' ? plus(`${plus(from, 32).slice(0, 7)}-01`, -1) : plus(from, 6);
  const wide = size === 'month' ? 'min-w-6' : 'min-w-8';
  const cols: string[] = [];
  for (let d = from; d <= to; d = plus(d, 1)) cols.push(d);
  const { data, error } = useGet<{ leave: LeaveRow[]; workDays: number[]; holidays: { date: string; name: string }[] }>(`${w.api}/leave/calendar?${new URLSearchParams({ from, to, ...(departmentId && { departmentId }), ...(w.branchId && { branchId: w.branchId }) })}`);
  const people = [...new Map((data?.leave ?? []).map((l) => [l.userId, l])).values()];
  const holiday = (d: string) => data?.holidays.find((h) => h.date === d)?.name;
  const off = (d: string) => !!data && (!data.workDays.includes(weekday(d)) || !!holiday(d));
  const move = (n: number) => setAt(size === 'month' ? (n > 0 ? plus(to, 1) : `${plus(from, -1).slice(0, 7)}-01`) : plus(from, n * 7));

  return (
    <Panel
      pad={false}
      title={size === 'month' ? label(from, { month: 'long', year: 'numeric' }) : `${label(from, { day: 'numeric', month: 'short' })} to ${label(to, { day: 'numeric', month: 'short', year: 'numeric' })}`}
      action={
        <div className="flex flex-wrap items-center justify-end gap-2">
          {departments.length > 0 && <div className="w-48"><ListSelect label="Department" hideLabel none="Every department" options={departments.map((d) => ({ id: d.id, label: d.name }))} value={departmentId} onChange={onDepartment} /></div>}
          <Segmented label="How much to show" value={size} onChange={setSize} items={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
          <Button size="sm" variant="ghost" onClick={() => setAt(today)}>Today</Button>
          <Button size="sm" variant="ghost" aria-label="Earlier" onClick={() => move(-1)}><ChevronLeft className="h-4 w-4" /></Button>
          <Button size="sm" variant="ghost" aria-label="Later" onClick={() => move(1)}><ChevronRight className="h-4 w-4" /></Button>
        </div>
      }
    >
      {error && <div className="p-5"><Notice>{error}</Notice></div>}
      {!data && !error && <div className="space-y-3 p-5"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>}
      {data && !people.length && <EmptyState title="Nobody is away">No leave in these dates.</EmptyState>}
      {data && people.length > 0 && (
        <div className="overflow-x-auto border-t border-line">
          <div role="table" aria-label="Leave calendar" className="min-w-max">
            <div role="row" className="flex border-b border-line">
              <div role="columnheader" className="sticky left-0 z-10 w-36 shrink-0 bg-surface px-4 py-2 text-xs font-medium text-muted sm:w-52">Who</div>
              {cols.map((d) => (
                <div key={d} role="columnheader" title={holiday(d)} className={`${wide} flex-1 py-1.5 text-center text-[11px] leading-tight ${d === today ? 'bg-brand-soft font-semibold text-fg' : off(d) ? 'bg-muted/14 text-muted' : 'text-muted'}`}>
                  <span className="block">{label(d, { weekday: 'narrow' })}</span>{Number(d.slice(8))}
                </div>
              ))}
            </div>
            {people.map((p) => (
              <div key={p.userId} role="row" className="relative flex border-b border-line last:border-0">
                <div role="rowheader" className="sticky left-0 z-10 w-36 shrink-0 bg-surface px-4 py-2.5 sm:w-52"><span className="block truncate text-sm font-medium text-fg">{p.name}</span><span className="block truncate text-xs text-muted">{p.department ?? p.jobTitle ?? ''}</span></div>
                {cols.map((d) => {
                  const l = data.leave.find((x) => x.userId === p.userId && x.startsOn <= d && x.endsOn >= d);
                  const first = l && (l.startsOn === d || d === from), last = l && (l.endsOn === d || d === to);
                  return (
                    <div key={d} role="cell" className={`flex ${wide} flex-1 items-center py-2 ${d === today ? 'bg-brand-soft/50' : off(d) ? 'bg-muted/14' : ''}`}>
                      {l && (
                        <Link
                          href={`${w.home}/leave/requests/${l.id}`} title={`${l.name}: ${l.type}, ${span(l.startsOn, l.endsOn)}${l.status === 'waiting' ? ' (waiting)' : ''}`} tabIndex={first ? 0 : -1} aria-label={first ? `${l.name}, ${l.type}, ${span(l.startsOn, l.endsOn)}${l.status === 'waiting' ? ', waiting' : ''}` : undefined} aria-hidden={!first}
                          className={`flex h-7 w-full items-center overflow-visible whitespace-nowrap text-[11px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-brand ${first ? 'rounded-l-full pl-2.5' : ''} ${last ? 'rounded-r-full' : ''} ${l.status === 'waiting' ? `border-y border-dashed border-warn bg-warn/14 text-fg ${first ? 'border-l' : ''} ${last ? 'border-r' : ''}` : 'bg-brand text-brand-fg'}`}
                        >
                          {first && <span className="relative z-[1]">{l.startsOn === l.endsOn || last ? '' : l.type}</span>}
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
      {data && people.length > 0 && <p className="flex flex-wrap gap-4 border-t border-line px-5 py-3 text-xs text-muted"><span className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-6 rounded-full bg-brand" />Approved</span><span className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-6 rounded-full border border-dashed border-warn bg-warn/14" />Waiting</span><span className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-6 rounded-sm bg-muted/14" />Weekend or holiday</span></p>}
    </Panel>
  );
}
