/** Four weeks of plans side by side: when each runs, how far it is, and the day it has to be finished. */
'use client';
import { ChevronLeft, ChevronRight, Flag } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui';
import { day, todayIn } from '@/lib/format';
import { useSession } from '@/lib/session';
import { PlanBadges } from './plan-parts';
import { PlanRow } from './types';

const DAY = 86_400_000;
const DAYS = 28;
const at = (d: string) => Date.parse(`${d}T00:00:00Z`);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const short = (t: number) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(t);

export function PlanTimeline({ rows }: { rows: PlanRow[] }) {
  const today = at(todayIn(useSession().branding.timezone));
  const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * DAY;
  const [weeks, setWeeks] = useState(0);
  const from = monday + weeks * 7 * DAY;
  const pos = (t: number) => ((t - from) / (DAYS * DAY)) * 100;
  const clamp = (n: number) => Math.min(100, Math.max(0, n));
  const shown = rows.map((p) => {
    const a = at(p.startsOn), end = Math.max(a, at((p.status === 'done' && p.finishedAt?.slice(0, 10)) || p.endsOn || p.dueOn || p.startsOn), p.status === 'running' ? today : 0) + DAY;
    return { p, a, end, due: p.dueOn ? at(p.dueOn) + DAY : null };
  });
  const seen = shown.filter((x) => x.a < from + DAYS * DAY && Math.max(x.end, x.due ?? 0) > from);
  return (
    <div className="px-4 pb-4 sm:px-5">
      <div className="flex items-center justify-between gap-3 py-3">
        <p className="text-sm font-medium text-fg">{day(iso(from))} to {day(iso(from + (DAYS - 1) * DAY))}</p>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" aria-label="A week earlier" icon={<ChevronLeft className="h-4 w-4" />} onClick={() => setWeeks(weeks - 1)} />
          <Button size="sm" variant="secondary" disabled={!weeks} onClick={() => setWeeks(0)}>Today</Button>
          <Button size="icon" variant="ghost" aria-label="A week later" icon={<ChevronRight className="h-4 w-4" />} onClick={() => setWeeks(weeks + 1)} />
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[44rem]">
          <div aria-hidden className="grid grid-cols-[13rem_1fr] border-b border-line pb-2 text-xs text-muted">
            <span />
            <div className="grid grid-cols-4">{[0, 1, 2, 3].map((w) => <span key={w} className="border-l border-line pl-2">{short(from + w * 7 * DAY)}</span>)}</div>
          </div>
          <ul>
            {seen.map(({ p, a, end, due }) => (
              <li key={p.id} className="border-b border-line last:border-0">
                <Link href={`/plans/${p.id}`} className="grid grid-cols-[13rem_1fr] items-center rounded-ctl py-3 outline-none transition hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brand">
                  <span className="min-w-0 space-y-1 pr-3"><span className="block truncate text-sm font-medium text-fg">{p.title}</span><PlanBadges plan={p} /></span>
                  <span className="relative block h-9">
                    <span aria-hidden className="absolute inset-0 grid grid-cols-4">{[0, 1, 2, 3].map((w) => <span key={w} className="border-l border-line" />)}</span>
                    {today >= from && today < from + DAYS * DAY && <span aria-hidden className="absolute inset-y-0 w-px bg-brand" style={{ left: `${pos(today)}%` }} />}
                    <span
                      title={`${day(p.startsOn)} to ${day(iso(end - DAY))}, ${p.finished} of ${p.steps} steps`}
                      className={`absolute top-1.5 h-6 overflow-hidden rounded-ctl ${p.status === 'planned' ? 'border border-dashed border-brand bg-brand-soft' : p.late || p.problem ? 'bg-warn/25' : 'bg-brand-soft'}`}
                      style={{ left: `${clamp(pos(a))}%`, width: `${Math.max(1.5, clamp(pos(end)) - clamp(pos(a)))}%` }}
                    >
                      <span className={`block h-full ${p.late || p.problem ? 'bg-warn' : 'bg-brand'}`} style={{ width: `${p.steps ? (p.finished / p.steps) * 100 : 0}%` }} />
                    </span>
                    {due !== null && due > from && due <= from + DAYS * DAY && <Flag role="img" aria-label={`Finish by ${day(p.dueOn!)}`} className={`absolute top-2.5 h-4 w-4 -translate-x-full ${due < end ? 'text-bad' : 'text-fg'}`} style={{ left: `${pos(due)}%` }} />}
                  </span>
                </Link>
              </li>
            ))}
            {!seen.length && <li className="py-10 text-center text-sm text-muted">No processes in these weeks.</li>}
          </ul>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">The filled part is the steps that are finished. The flag is the day it has to be ready.</p>
    </div>
  );
}
