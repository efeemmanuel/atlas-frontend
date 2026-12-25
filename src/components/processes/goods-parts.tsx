/** The goods of a process on its page: the counts of each step, every product's way through, its orders, who pays for what is missing, and what it is joined to. */
'use client';
import { ArrowRight, ClipboardCheck, EyeOff, Link2, PackageCheck, PackageMinus, PackageX, Truck, Warehouse } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ReactNode, useState } from 'react';
import { useGet } from '@/components/platform/types';
import { Badge, Button, FormDialog, Notice, Panel, Skeleton, TextLink } from '@/components/ui';
import { exactMoney, num, when, words } from '@/lib/format';
import { useSession } from '@/lib/session';
import { Counting, Flow, Plan, PlanStep, RunOrder, Sheet, SHEET_TITLE } from './types';

export const amount = (n: number, unit: string) => `${num(n)} ${unit}`;
export const sheetHref = (runId: string, id: string) => `/plans/${runId}/counts/${id}`;
const STATE = { open: ['To count', 'warn'], counted: ['To approve', 'warn'], approved: ['Approved', 'ok'] } as const;

/** Less than expected in red, more in amber, the same in green: always with words, never colour alone. */
export function Gap({ gap, unit }: { gap: number | null; unit: string }) {
  if (gap === null) return <span className="text-muted">—</span>;
  if (!gap) return <span className="text-ok">All there</span>;
  return <span className={`font-medium ${gap < 0 ? 'text-bad' : 'text-warn'}`}>{amount(Math.abs(gap), unit)} {gap < 0 ? 'short' : 'too many'}</span>;
}

/** The counts of one step, each with its next button. */
export function StepSheets({ plan: j, step }: { plan: Plan; step: PlanStep }) {
  const router = useRouter();
  const zone = useSession().branding.timezone;
  const sheets = j.counting?.sheets.filter((c) => c.stepId === step.id) ?? [];
  if (!sheets.length) return null;
  return (
    <ul className="mt-3 space-y-2">
      {sheets.map((c) => {
        const [label, tone] = STATE[c.status];
        const go = () => router.push(sheetHref(j.id, c.id));
        const gaps = c.lines.filter((l) => l.gap);
        return (
          <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-ctl border border-line bg-surface-2/60 p-3">
            <div className="min-w-0 flex-1 basis-52">
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-fg">
                <TextLink href={sheetHref(j.id, c.id)}>{c.order ? `${c.order.number}, ${c.order.customer}` : c.kind === 'send' ? `${c.place} to ${c.other}` : c.kind === 'arrive' ? `Arriving at ${c.place}` : c.place}</TextLink>
                <Badge tone={tone}>{label}</Badge>
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {c.status === 'open' ? c.lines.map((l) => (l.expected === null ? l.name : `${amount(l.expected, l.unit)} ${l.name}`)).join(', ')
                  : [`Counted by ${c.countedBy ?? 'someone who left'}`, c.matched ? 'everything is there' : c.approvedBy && `approved by ${c.approvedBy}`, when(c.approvedAt ?? c.countedAt!, zone)].filter(Boolean).join(' · ')}
              </p>
              {c.status !== 'open' && !c.lines.some((l) => l.gap === null) && <p className="mt-0.5 text-xs">{gaps.length ? gaps.map((l) => <span key={l.productId} className="mr-3"><span className="text-muted">{l.name}: </span><Gap gap={l.gap} unit={l.unit} /></span>) : <Gap gap={0} unit="" />}</p>}
              {c.you.knows && <p className="mt-0.5 text-xs text-muted">Somebody else has to count this: you know the number already.</p>}
              {c.you.own && <p className="mt-0.5 text-xs text-muted">Somebody else has to approve your count.</p>}
            </div>
            {j.status === 'running' && c.you.count && <Button size="sm" icon={<ClipboardCheck className="h-3.5 w-3.5" />} onClick={go}>{c.rounds.length ? 'Count again' : 'Count'}</Button>}
            {j.status === 'running' && c.you.approve && <Button size="sm" onClick={go}>Look and approve</Button>}
          </li>
        );
      })}
    </ul>
  );
}

// ------------------------------------------------------------------- the way through

const STAGES: { icon: ReactNode; label: string; of: (f: Flow) => number; always?: boolean; tone?: string }[] = [
  { icon: <PackageCheck />, label: 'Came in', of: (f) => f.came, always: true },
  // Only once something came in: before that nobody knows.
  { icon: <PackageX />, label: 'Short on arrival', of: (f) => (f.came ? Math.max(0, Math.round(((f.expected ?? 0) - f.came) * 1000) / 1000) : 0), tone: 'text-bad' },
  { icon: <Link2 />, label: 'Joined from before', of: (f) => f.joined },
  { icon: <Truck />, label: 'On the way', of: (f) => f.onTheWay },
  { icon: <PackageMinus />, label: 'Went out', of: (f) => f.out, always: true },
  { icon: <ArrowRight />, label: 'Went to the next', of: (f) => f.passedOn },
  { icon: <PackageX />, label: 'Went missing', of: (f) => f.missing, always: true, tone: 'text-bad' },
  { icon: <PackageCheck />, label: 'Found', of: (f) => f.found },
  { icon: <Warehouse />, label: 'Left', of: (f) => f.left, always: true },
];
/** Expected, came in, went out, missing, left: the sum of every product. */
export function FlowPanel({ counting: c }: { counting: Counting }) {
  if (!c.flow) return <Panel title="Where the goods are"><p className="flex items-center gap-2 text-sm text-muted"><EyeOff aria-hidden className="h-4 w-4 shrink-0" />Hidden because you count these goods. Nobody who counts is told the numbers beforehand.</p></Panel>;
  if (!c.flow.length) return null;
  return (
    <Panel title="Where the goods are">
      <ul className="space-y-6">
        {c.flow.map((f) => (
          <li key={f.productId}>
            <p className="flex flex-wrap justify-between gap-x-3 text-sm"><span className="font-medium text-fg">{f.name}</span>{!!f.expected && <span className="tabular-nums text-muted">{amount(f.expected, f.unit)} expected</span>}</p>
            <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STAGES.filter((x) => x.always || x.of(f)).map((x) => (
                <div key={x.label} className="rounded-ctl bg-surface-2 p-3">
                  <dt className="flex items-center gap-1.5 text-xs text-muted [&>svg]:h-3.5 [&>svg]:w-3.5">{x.icon}{x.label}</dt>
                  <dd className={`mt-1 text-lg font-semibold tabular-nums ${x.tone && x.of(f) ? x.tone : 'text-fg'}`}>{num(x.of(f))}</dd>
                </div>
              ))}
            </dl>
            {f.places.length > 0 && <p className="mt-2 text-xs text-muted">Now at {f.places.map((p) => `${p.name} (${amount(p.quantity, f.unit)})`).join(', ')}</p>}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

// ------------------------------------------------------------------------- orders

export const TIERS: Record<string, string> = { wholesale: 'Wholesaler', wholesaler: 'Wholesaler', retail: 'Retailer', retailer: 'Retailer' };
export function OrdersPanel({ plan: j, busy, onRest }: { plan: Plan; busy: boolean; onRest: (orderId: string) => void }) {
  const s = useSession();
  const router = useRouter();
  const orders = j.counting?.orders ?? [];
  if (!orders.length) return null;
  const out = j.steps.some((x) => x.goods === 'out' && x.status === 'active') && j.status === 'running';
  const logistics = s.moduleOn('shipments');
  const sees = s.moduleOn('orders') && s.can('orders.view');
  const waiting = (o: RunOrder) => j.counting!.sheets.some((c) => c.order?.id === o.id && c.status !== 'approved');
  /** With Logistics a driver is chosen before the goods leave. */
  const driver = (o: RunOrder) => logistics && s.can('shipments.assign') && out && waiting(o) && (!o.shipmentId || o.shipmentStatus === 'draft' || o.shipmentStatus === 'delivered');
  return (
    <Panel title="Orders from customers">
      <ul className="divide-y divide-line">
        {orders.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0 flex-1 basis-48">
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-fg">{sees ? <TextLink href={`/orders/${o.id}`}>{o.number}</TextLink> : o.number}<Badge status={o.status}>{words(o.status)}</Badge></p>
              <p className="mt-0.5 text-xs text-muted">{[o.customer, o.tier && (TIERS[o.tier] ?? words(o.tier)), !!o.stillToGo && `${num(o.stillToGo)} still to go`].filter(Boolean).join(' · ')}</p>
            </div>
            {logistics && o.shipmentId && s.can('shipments.view') && !driver(o) && <span className="text-xs"><TextLink href={`/shipments/${o.shipmentId}`}>{words(o.shipmentStatus!)}</TextLink></span>}
            {driver(o) && <Button size="sm" variant="secondary" icon={<Truck className="h-3.5 w-3.5" />} onClick={() => router.push(o.shipmentId && o.shipmentStatus === 'draft' ? `/shipments/${o.shipmentId}` : `/orders/${o.id}`)}>Choose the driver</Button>}
            {out && o.more && !waiting(o) && s.canAt('processes.update', j.branchId) && ['confirmed', 'processing', 'partially_fulfilled'].includes(o.status) && <Button size="sm" variant="secondary" busy={busy} onClick={() => onRest(o.id)}>Count the rest</Button>}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

// ----------------------------------------------------------------- what is missing

export function MissingPanel({ plan: j, busy, onPaid }: { plan: Plan; busy: boolean; onPaid: (c: Sheet, paid: boolean) => void }) {
  const { currency, timezone } = useSession().branding;
  const lost = j.counting?.sheets.filter((c) => c.payer) ?? [];
  if (!lost.length) return null;
  return (
    <Panel title="What is missing, and who pays">
      <ul className="divide-y divide-line">
        {lost.map((c) => (
          <li key={c.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0 flex-1 basis-56 text-sm">
              <p className="font-medium text-fg">{c.lines.filter((l) => (l.gap ?? 0) < 0).map((l) => `${amount(-l.gap!, l.unit)} ${l.name}`).join(', ')}</p>
              <p className="mt-0.5 text-xs text-muted"><TextLink href={sheetHref(j.id, c.id)}>{c.step}</TextLink>, {c.place}. {c.gapReason}</p>
              <p className="mt-0.5 text-xs text-muted">{c.payer === 'business' ? 'The business carries it' : `${c.payerName} pays${c.payAmount ? ` ${exactMoney(c.payAmount, currency)}` : ''}`}{c.worth ? ` · worth ${exactMoney(c.worth, currency)}` : ''}</p>
            </div>
            {c.payer !== 'business' && <Badge tone={c.paidAt ? 'ok' : 'warn'}>{c.paidAt ? `Paid ${when(c.paidAt, timezone)}` : 'Not paid yet'}</Badge>}
            {c.you.pay && <Button size="sm" variant="secondary" busy={busy} onClick={() => onPaid(c, !c.paidAt)}>{c.paidAt ? 'Not paid after all' : 'It was paid'}</Button>}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

// ------------------------------------------------------------------------ joining

export function JoinedPanel({ counting: c }: { counting: Counting }) {
  if (!c.joins.length) return null;
  return (
    <Panel title="Joined with">
      <ul className="space-y-2 text-sm">
        {c.joins.map((x) => <li key={`${x.id}${x.from}`}><TextLink href={`/plans/${x.id}`}>{x.title}</TextLink><span className="block text-xs text-muted">{x.quantity === null ? (x.from ? 'Goods came from it' : 'Goods went on to it') : x.from ? `${num(x.quantity)} units came from it` : `${num(x.quantity)} units went on to it`}</span></li>)}
      </ul>
    </Panel>
  );
}

interface Joinable { id: string; number: string; title: string; status: string; goods: { name: string; unit: string; quantity: number }[] }
export function JoinDialog({ id, busy, error, onClose, onJoin }: { id: string; busy: boolean; error: string; onClose: () => void; onJoin: (runId: string) => void }) {
  const { data, error: failed } = useGet<Joinable[]>(`/process-runs/${id}/joinable`);
  const [from, setFrom] = useState('');
  const picked = from || (data?.length === 1 ? data[0].id : '');
  return (
    <FormDialog title="Join goods left over" submitLabel="Join" onClose={onClose} onSubmit={() => picked && onJoin(picked)} busy={busy} error={error || failed}>
      <p className="text-sm text-muted">What another process has left goes on here. It stays marked as that one&apos;s goods, and leaves first.</p>
      {!data && !failed && <Skeleton className="h-20 w-full" />}
      {data && !data.length && <Notice tone="info">No other process has goods left that are fully counted.</Notice>}
      <div role="radiogroup" aria-label="Processes with goods left" className="space-y-2">
        {data?.map((x) => (
          <label key={x.id} className={`flex cursor-pointer items-start gap-3 rounded-ctl border p-3 ${picked === x.id ? 'border-brand bg-brand-soft' : 'border-line'}`}>
            <input type="radio" name="from" required checked={picked === x.id} onChange={() => setFrom(x.id)} className="mt-1 accent-brand" />
            <span className="min-w-0 text-sm"><span className="font-medium text-fg">{x.title}</span><span className="block text-xs text-muted">{x.number} · {x.goods.map((g) => `${amount(g.quantity, g.unit)} ${g.name}`).join(', ')}</span></span>
          </label>
        ))}
      </div>
    </FormDialog>
  );
}
export { SHEET_TITLE };
