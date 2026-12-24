/** Every pair of hands goods went through, with the quantity at each step, who counted it, and where it dropped. */
'use client';
import { useGet } from '@/components/platform/types';
import { usePeople } from '@/components/handovers/people';
import { Badge, Notice, Panel, Skeleton, TextLink, Track } from '@/components/ui';
import { num, signed, when, words } from '@/lib/format';
import { useSession } from '@/lib/session';
import { docHref } from './types';

interface ChainStep {
  step: string; reference: string; quantity: number | null; at: string | null; where?: string | null; gap?: number | null; note?: string | null;
  checked?: { handover: string; makerId: string; checkerId: string | null; rounds: number } | null;
  doc?: { type: string; id: string };
}
const SAID: Record<string, string> = { produced: 'Made', sent: 'Sent to another warehouse', loaded: 'Loaded for a customer', delivered: 'Delivered', 'taken off': 'Taken off the stock', found: 'Found', 'used to make something': 'Used to make something else' };
const title = (s: string) => SAID[s] ?? words(s);

function Step({ x, unit, nameOf }: { x: ChainStep; unit: string; nameOf: (id: string) => string }) {
  const s = useSession();
  const href = docHref(s, x.doc?.type, x.doc?.id);
  return (
    <div className="mt-0.5 space-y-1 text-sm">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
        {x.quantity != null && <b className="font-semibold tabular-nums text-fg">{num(x.quantity)} {unit}</b>}
        {!!x.gap && <Badge tone={x.gap < 0 ? 'bad' : 'ok'} dot={false}>{signed(x.gap)}</Badge>}
        {x.reference && (href ? <TextLink href={href}>{x.reference}</TextLink> : x.reference)}
      </p>
      <p className="text-xs text-muted">{[x.where, x.at && when(x.at, s.branding.timezone)].filter(Boolean).join(', ')}</p>
      {x.checked && <p className="text-xs text-muted">Counted by {nameOf(x.checked.makerId)}{x.checked.checkerId && ` and checked by ${nameOf(x.checked.checkerId)}`}{x.checked.rounds > 1 && `, after ${x.checked.rounds} rounds`}</p>}
      {x.note && <p className="text-xs text-muted">{x.note}</p>}
    </div>
  );
}
const people = (steps: ChainStep[]) => steps.flatMap((x) => [x.checked?.makerId, x.checked?.checkerId]);
const track = (steps: ChainStep[], unit: string, nameOf: (id: string) => string) => steps.map((x, i) => ({ id: String(i), title: title(x.step), state: (x.gap ?? 0) < 0 ? 'bad' as const : 'plain' as const, children: <Step x={x} unit={unit} nameOf={nameOf} /> }));

export function BatchJourney({ id, unit }: { id: string; unit: string }) {
  const { data, error } = useGet<{ steps: ChainStep[] }>(`/chain/batch/${id}`);
  const nameOf = usePeople(people(data?.steps ?? []));
  return (
    <Panel title="Its journey">
      {error && <Notice>{error}</Notice>}
      {!data && !error && <Skeleton className="h-40 w-full" />}
      {data && (data.steps.length ? <Track label="Journey of the batch" items={track(data.steps, unit, nameOf)} /> : <p className="text-sm text-muted">Nothing has moved yet.</p>)}
    </Panel>
  );
}

/** On an order: from loading to the customer's door. Shows nothing before something was loaded, or to people who may not see it. */
export function OrderJourney({ orderId, product }: { orderId: string; product: (id: string) => { name?: string; unitCode?: string } | null | undefined }) {
  const s = useSession();
  const may = s.moduleOn('inventory') && s.can('chain.view');
  const { data } = useGet<{ lines: { orderLineId: string; lineNumber: number; productId: string; steps: ChainStep[] }[] }>(may ? `/chain/order/${orderId}` : null);
  const lines = data?.lines.filter((l) => l.steps.some((x) => x.step === 'loaded')) ?? [];
  const nameOf = usePeople(people(lines.flatMap((l) => l.steps)));
  if (!lines.length) return null;
  return (
    <Panel title="From loading to the customer">
      <div className="space-y-6">
        {lines.map((l) => {
          const p = product(l.productId);
          return (
            <section key={l.orderLineId}>
              <h3 className="mb-3 text-sm font-semibold text-fg">{p?.name ?? `Line ${l.lineNumber}`}</h3>
              <Track label={`Steps of ${p?.name ?? `line ${l.lineNumber}`}`} items={track(l.steps.filter((x) => x.step !== 'ordered' && x.step !== 'planned'), p?.unitCode ?? '', nameOf)} />
            </section>
          );
        })}
      </div>
    </Panel>
  );
}
