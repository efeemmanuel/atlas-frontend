/** How a driver's trips went in the last 90 days, part by part. Never a verdict: with too few trips it says so. */
'use client';
import { useGet } from '@/components/platform/types';
import { About, Meter, Notice, Panel, Skeleton } from '@/components/ui';
import { num } from '@/lib/format';

interface Score { days: number; trips: number; score: number | null; parts: { key: 'on_time' | 'delivered' | 'receipts' | 'answers' | 'checks'; good: number; of: number; percent: number | null }[] }
const PART = { on_time: 'On time', delivered: 'Delivered, not failed', receipts: 'Trip money accounted for within 3 days', answers: 'Answered Atlas on the road', checks: 'Safety check done by the driver' };

export function DriverScore({ id }: { id: string }) {
  const { data: x, error } = useGet<Score>(`/drivers/${id}/score`);
  if (error) return <Panel title="Score"><Notice>{error}</Notice></Panel>;
  if (!x) return <Panel title="Score"><Skeleton className="h-24 w-full" /></Panel>;
  return (
    <Panel title="Score" action={<span className="text-xs text-muted">Last {x.days} days</span>}>
      <p className="text-3xl font-semibold tabular-nums text-fg">{x.score === null ? <span className="text-sm font-normal text-muted">{x.trips < 5 ? `Not enough trips yet: ${num(x.trips)} of at least 5.` : 'Not enough records yet.'}</span> : <>{x.score}<span className="text-base font-normal text-muted"> of 100</span> <span className="text-base"><About text="The average of the parts below: on time counts most, then delivered. A part with fewer than 5 records is left out. Traffic and customers play a part too, so talk before you judge." /></span></>}</p>
      {x.trips > 0 && <div className="mt-4 space-y-3">{x.parts.filter((p) => p.of > 0).map((p) => <Meter key={p.key} label={PART[p.key]} value={p.good} of={p.of} text={`${num(p.good)} of ${num(p.of)}${p.percent === null ? ', too few to count' : ''}`} />)}</div>}
    </Panel>
  );
}
