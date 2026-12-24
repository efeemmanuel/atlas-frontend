/** What a plan needs, as the API worked it out: days, stock or materials, loads and money. Whatever isn't known, or isn't this person's to see, is said in words. */
'use client';
import { CalendarClock, CircleCheckBig, TriangleAlert } from 'lucide-react';
import { ReactNode } from 'react';
import { Fact, Facts, TextLink } from '@/components/ui';
import { day, money, num } from '@/lib/format';
import { useSession } from '@/lib/session';
import { Estimate, Needs } from './types';

const plural = (n: number, one: string, more = `${one}s`) => `${num(n)} ${n === 1 ? one : more}`;
const dayOf = (t: string, timeZone?: string) => new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone }).format(new Date(t));

function Verdict({ good, children }: { good: boolean; children: ReactNode }) {
  const Icon = good ? CircleCheckBig : TriangleAlert;
  return <p className={`flex gap-2 text-sm font-medium ${good ? 'text-ok' : 'text-warn'}`}><Icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0" /><span>{children}</span></p>;
}
const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-2.5 border-t border-line pt-4 first:border-0 first:pt-0"><h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{title}</h3>{children}</section>
);

/** Will it be ready in time, and how the days were found. */
export function Timing({ e }: { e: Estimate }) {
  const zone = useSession().branding.timezone;
  if (!e.endsAt) return <p className="text-sm text-muted">These steps have no times, so Atlas can&apos;t say when it ends.</p>;
  const end = day(dayOf(e.endsAt, zone));
  const making = e.steps.find((s) => s.from === 'output');
  const slow = e.makes && e.goods.some((g) => !g.perDay);
  return (
    <Part title="Time">
      {e.spareDays === null ? <p className="flex gap-2 text-sm font-medium text-fg"><CalendarClock aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-brand" />Ready about {end}</p>
        : e.spareDays >= 0 ? <Verdict good>Ready about {end}{e.spareDays > 0 ? `, ${plural(e.spareDays, 'day')} to spare` : ', just in time'}</Verdict>
        : <Verdict good={false}>Ready about {end}, {plural(-e.spareDays, 'day')} too late. Start earlier, ask for less, or move the day.</Verdict>}
      {making && <p className="text-xs text-muted">{e.goods.map((g) => `${num(g.perDay!)} ${g.unit} of ${g.name} a day`).join(', ')}, as this branch really made before.</p>}
      {slow && <p className="text-xs text-muted">Not enough data yet to say how long making takes: Atlas needs three days of production. Until then it uses the time in the process.</p>}
    </Part>
  );
}

export function NeedsList({ n }: { n: Needs }) {
  const s = useSession();
  const cur = s.branding.currency;
  const rows = n.makes ? n.materials : n.goods.filter((g) => g.productId).map((g) => ({ productId: g.productId!, name: g.name, unit: g.unit, needed: g.planned, free: g.free, short: g.short }));
  const lacking = (rows ?? []).filter((r) => r.short);
  const known = !!rows?.length && rows.every((r) => r.free !== null);
  const noRecipe = n.makes ? n.goods.filter((g) => g.hasRecipe === false) : [];
  const { load: l, money: m } = n;
  const profit = m?.cost && m.value && !m.costUnknown && !m.priceUnknown ? m.value - m.cost : null;
  return (
    <>
      {((rows?.length ?? 0) > 0 || noRecipe.length > 0) && (
        <Part title={n.makes ? 'Materials' : 'Stock'}>
          {known && (lacking.length ? <Verdict good={false}>{lacking.length === 1 ? `${lacking[0].name} is short` : `${num(lacking.length)} are short`}</Verdict> : <Verdict good>Everything is in this branch</Verdict>)}
          <ul className="space-y-2 text-sm">
            {rows?.map((r) => (
              <li key={r.productId} className="flex justify-between gap-3">
                <span className="min-w-0 text-fg">{r.name}</span>
                <span className="shrink-0 text-right tabular-nums text-fg">{num(r.needed)} {r.unit}{r.free !== null && <span className={`block text-xs ${r.short ? 'font-medium text-warn' : 'text-muted'}`}>{r.short ? `${num(r.short)} short` : `${num(r.free)} free`}</span>}</span>
              </li>
            ))}
          </ul>
          {noRecipe.length > 0 && <p className="text-xs text-muted">{noRecipe.map((g) => g.name).join(', ')} {noRecipe.length === 1 ? 'has' : 'have'} no recipe, so the materials can&apos;t be worked out.{s.can('recipes.manage') && <> <TextLink href="/recipes/new">Write one</TextLink></>}</p>}
        </Part>
      )}
      {l && (l.kg > 0 || l.unweighed > 0) && (
        <Part title="Transport">
          {l.kg > 0 && <p className="text-sm text-fg">{num(l.kg)} kg{l.vehicles !== null && (l.trips! > 1 ? `: more than your ${plural(l.fleet, 'vehicle')} can carry at once. Each goes ${num(l.trips!)} times.` : `: ${num(l.vehicles)} of your ${plural(l.fleet, 'vehicle')} can carry it in one go.`)}</p>}
          {l.kg > 0 && l.vehicles === null && s.can('vehicles.view') && <p className="text-xs text-muted">Write what your vehicles may carry, in kg or tonnes, to see how many you need.</p>}
          {l.unweighed > 0 && <p className="text-xs text-muted">{plural(l.unweighed, 'product has', 'products have')} no weight, so {l.unweighed === 1 ? 'it isn’t' : 'they aren’t'} counted.</p>}
        </Part>
      )}
      {m && (m.cost !== null || m.value !== null) && (
        <Part title="Money">
          <Facts>
            <Fact label={n.makes ? 'Materials cost' : 'Goods cost'}>{m.cost !== null && money(m.cost, cur)}</Fact>
            <Fact label="Sells for">{m.value !== null && money(m.value, cur)}</Fact>
            <Fact label="Left over">{profit !== null && <span className={profit < 0 ? 'text-bad' : 'text-ok'}>{money(profit, cur)}</span>}</Fact>
          </Facts>
          <p className="text-xs text-muted">{m.costUnknown > 0 || m.priceUnknown > 0 ? 'Not complete: some products have no cost or price yet.' : 'At today’s costs and prices, before wages and delivery.'}</p>
        </Part>
      )}
    </>
  );
}
