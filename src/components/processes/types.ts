/** Processes (how work should go) and jobs (real work that follows one), as the API returns them. */
import { num } from '@/lib/format';

export type Moment = 'order_confirmed' | 'goods_received' | 'goods_made' | 'transfer_sent' | 'transfer_received' | 'driver_assigned' | 'goods_left' | 'goods_delivered';
export type RecordType = 'order' | 'shipment' | 'transfer' | 'goods_receipt' | 'production';

export interface StepDef { name: string; help: string | null; minutes: number | null; doneWhen: Moment | null; needsCheck: boolean; shared: boolean }
export interface ProcessRow { id: string; number: string; name: string; description: string | null; isActive: boolean; version: number | null; steps: number; waiting: boolean; running: number; updatedAt: string }
export interface Version { id: string; version: number; name: string; description: string | null; steps: StepDef[]; status: 'waiting' | 'approved' | 'refused' | 'withdrawn' | 'replaced'; note: string | null; by: string | null; at: string; decidedBy: string | null; decidedAt: string | null; decisionNote: string | null }
export interface FullProcess { id: string; number: string; name: string; description: string | null; isActive: boolean; currentVersionId: string | null; versions: Version[]; times: { position: number; minutes: number; times: number }[]; mine: boolean; mayDecide: boolean }
export interface Options { moments: { key: Moment; name: string }[]; templates: { key: string; name: string; description: string; steps: StepDef[] }[] }

export interface JobRow { id: string; number: string; title: string; status: 'running' | 'done' | 'cancelled'; branchId: string; dueOn: string | null; startedAt: string; finishedAt: string | null; process: string; late: boolean; problem: boolean; checking: boolean; steps: number; finished: number; step: string | null }
export interface JobStep extends StepDef { id: string; status: 'waiting' | 'active' | 'checking' | 'done' | 'skipped'; plannedAt: string | null; startedAt: string | null; doneAt: string | null; doneBy: string | null; automatic: boolean; problem: string | null; problemAt: string | null; late: boolean; mayCheck: boolean }
export interface Goods { productId: string | null; name: string; unit: string; planned: number; made: number; received: number; left: number; delivered: number }
export interface Job {
  id: string; number: string; title: string; status: 'running' | 'done' | 'cancelled'; branchId: string; dueOn: string | null; note: string | null; startedAt: string; startedBy: string | null; finishedAt: string | null;
  process: { id: string; name: string; version: number };
  location: { id: string; name: string | null } | null;
  vehicles: { planned: number | null; actual: number };
  goods: Goods[];
  steps: JobStep[];
  links: { id: string; recordType: RecordType; recordId: string; label: string }[];
  history: { id: string; kind: string; about: string | null; note: string | null; by: string | null; at: string }[];
  shareUrl: string | null;
}

/** The records a job can be about: what they need, where they open, and whether the goods can be read from them. */
export const RECORDS: Record<RecordType, { label: string; module: string; permission: string; href: (id: string) => string; goods?: boolean }> = {
  order: { label: 'Order', module: 'orders', permission: 'orders.view', href: (id) => `/orders/${id}`, goods: true },
  shipment: { label: 'Shipment', module: 'shipments', permission: 'shipments.view', href: (id) => `/shipments/${id}`, goods: true },
  transfer: { label: 'Transfer', module: 'transfers', permission: 'transfers.view', href: (id) => `/transfers/${id}`, goods: true },
  goods_receipt: { label: 'Goods receipt', module: 'inventory', permission: 'inventory.view', href: (id) => `/goods-receipts/${id}` },
  production: { label: 'Production', module: 'production', permission: 'production.view', href: (id) => `/production/${id}` },
};

export const MOMENT_TEXT: Record<Moment, string> = {
  order_confirmed: 'when the order is confirmed',
  goods_received: 'when the goods receipt is added to stock',
  goods_made: 'when production is recorded',
  transfer_sent: 'when the transfer leaves',
  transfer_received: 'when the transfer is received',
  driver_assigned: 'when every shipment has a driver and vehicle',
  goods_left: 'when every shipment has left',
  goods_delivered: 'when everything is delivered',
};
export const VERSION_TEXT = { waiting: 'Waiting for approval', approved: 'In use', refused: 'Refused', withdrawn: 'Withdrawn', replaced: 'Replaced' } as const;
export const VERSION_TONE = { waiting: 'warn', approved: 'ok', refused: 'bad', withdrawn: 'neutral', replaced: 'neutral' } as const;

const plural = (n: number, word: string) => `${num(n)} ${word}${n === 1 ? '' : 's'}`;
/** 45 minutes, 3 hours, 1 day 4 hours. */
export function span(minutes: number) {
  const m = Math.max(0, Math.round(minutes));
  if (m < 1) return 'less than a minute';
  if (m < 60) return plural(m, 'minute');
  const [days, hours, rest] = [Math.floor(m / 1440), Math.floor((m % 1440) / 60), m % 60];
  return days ? [plural(days, 'day'), hours && plural(hours, 'hour')].filter(Boolean).join(' ') : [plural(hours, 'hour'), rest && `${rest} min`].filter(Boolean).join(' ');
}
export const minutesBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 60_000;

/** What a change does, in plain sentences. Steps are matched by name. */
export function changes(from: Version | undefined, to: Version): string[] {
  if (!from) return [];
  const out: string[] = [];
  if (from.name !== to.name) out.push(`Name: "${from.name}" becomes "${to.name}"`);
  if ((from.description ?? '') !== (to.description ?? '')) out.push('The description changes');
  const old = new Map(from.steps.map((s) => [s.name, s]));
  const now = new Set(to.steps.map((s) => s.name));
  for (const s of from.steps) if (!now.has(s.name)) out.push(`Removed: ${s.name}`);
  for (const s of to.steps) {
    const was = old.get(s.name);
    if (!was) { out.push(`New step: ${s.name}`); continue; }
    if (was.minutes !== s.minutes) out.push(`${s.name}: time ${was.minutes ? span(was.minutes) : 'not set'} becomes ${s.minutes ? span(s.minutes) : 'not set'}`);
    if (was.doneWhen !== s.doneWhen) out.push(`${s.name}: ${s.doneWhen ? `now finishes by itself ${MOMENT_TEXT[s.doneWhen]}` : 'now finished by a person'}`);
    if (was.needsCheck !== s.needsCheck) out.push(`${s.name}: ${s.needsCheck ? 'a second person now checks it' : 'no longer checked by a second person'}`);
    if (was.shared !== s.shared) out.push(`${s.name}: ${s.shared ? 'customers can now see it' : 'customers no longer see it'}`);
    if ((was.help ?? '') !== (s.help ?? '')) out.push(`${s.name}: the instructions change`);
  }
  const order = (steps: StepDef[], other: Set<string>) => steps.filter((s) => other.has(s.name)).map((s) => s.name).join('|');
  if (order(from.steps, now) !== order(to.steps, new Set(old.keys()))) out.push('The order of the steps changes');
  return out;
}
