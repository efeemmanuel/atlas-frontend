/** What a vehicle earned, cost and used. The API works it out; what isn't known is said, not guessed. */
'use client';
import { useState } from 'react';
import { useGet } from '@/components/platform/types';
import { About, Badge, Fact, Facts, Notice, Panel, Segmented, Skeleton } from '@/components/ui';
import { money, num } from '@/lib/format';

interface Results {
  days: number; currency: string; trips: number; earned: number | null; /** Payment days while it was given out. */ given: number | null; unpriced: number; cost: number; servicing: number | null; left: number | null;
  fuel: { trips: number; km: number | null; litres: number | null; perLitre: number | null; should: number | null; high: boolean };
}
export function VehicleResults({ id }: { id: string }) {
  const [days, setDays] = useState('30');
  const { data: r, error } = useGet<Results>(`/vehicles/${id}/results?days=${days}`);
  const cash = (n: number) => money(n, r!.currency);
  return (
    <Panel title="What it earned" action={<Segmented label="Period" value={days} onChange={setDays} items={[{ value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: '365', label: 'Year' }]} />}>
      {error && <Notice>{error}</Notice>}
      {!r && !error && <Skeleton className="h-20 w-full" />}
      {r && !r.trips && !r.servicing && r.given === null && <p className="text-sm text-muted">No trips in this period.</p>}
      {r && (r.trips > 0 || !!r.servicing || r.given !== null) && (
        <>
          <Facts>
            <Fact label="Trips">{num(r.trips)}</Fact>
            <Fact label="Customers pay">{r.earned === null ? '—' : cash(r.earned)}</Fact>
            <Fact label="Given out">{r.given !== null && cash(r.given)}</Fact>
            <Fact label="Cost of the trips">{cash(r.cost)}</Fact>
            <Fact label="Servicing">{r.servicing === null ? '—' : cash(r.servicing)}</Fact>
            <Fact label="Left">{r.left === null ? '—' : <span className={r.left < 0 ? 'text-bad' : 'text-ok'}>{cash(r.left)} <About text="What customers pay for deliveries that left in this period, and what was due for giving it out, paid or not, less what those trips cost and less servicing. Buying the vehicle, insurance and salaries are not in it." /></span>}</Fact>
            <Fact label="Fuel">{r.fuel.perLitre === null ? '—' : <span className="inline-flex flex-wrap items-center gap-2">{num(r.fuel.perLitre)} km a litre{r.fuel.should !== null && ` (should be ${num(r.fuel.should)})`}{r.fuel.high && <Badge tone="warn">Uses too much</Badge>}</span>}</Fact>
          </Facts>
          {r.unpriced > 0 && <p className="mt-4 text-xs text-muted">{num(r.unpriced)} of these deliveries {r.unpriced === 1 ? 'has' : 'have'} no price yet, so {r.earned === null ? 'Atlas can’t say what it earned' : 'it earned more than this'}. Add what the customer pays on the shipment, under Trip.</p>}
          {r.fuel.perLitre === null && <p className="mt-2 text-xs text-muted">Fuel shows once a trip has the odometer at both ends and a counted fuel receipt.</p>}
        </>
      )}
    </Panel>
  );
}
