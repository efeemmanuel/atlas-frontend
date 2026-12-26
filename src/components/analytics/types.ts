/** Analytics as the API returns it. A figure somebody may not see is simply not there. */
'use client';
import { change, money, num } from '@/lib/format';
import { useSession } from '@/lib/session';

type Kind = 'money' | 'count' | 'quantity';
/** Every figure: its name on screen, what it is, and whether a rise is good news. */
export const MEASURES = {
  orders: ['Orders', 'count', 'up'], cancelled: ['Cancelled orders', 'count', 'down'], units: ['Units sold', 'quantity', 'up'], orderValue: ['Order value', 'money', 'up'], discounts: ['Discounts', 'money', 'down'],
  invoiced: ['Charged', 'money', 'up'], paid: ['Paid', 'money', 'up'], goodsCost: ['Cost of goods', 'money', 'down'], unknownCost: ['Charged, cost unknown', 'money', 'down'], profit: ['Profit on goods', 'money', 'up'], orderProfit: ['Profit on orders', 'money', 'up'],
  delivered: ['Deliveries', 'count', 'up'], late: ['Late deliveries', 'count', 'down'], failed: ['Failed deliveries', 'count', 'down'], deliveryCosts: ['Delivery costs', 'money', 'down'], deliveryIncome: ['Charged for deliveries', 'money', 'up'], deliveryProfit: ['Profit on deliveries', 'money', 'up'], fuel: ['Litres of fuel', 'quantity', 'down'], waitingHours: ['Hours waiting at customers', 'quantity', 'down'], service: ['Vehicle service', 'money', 'down'],
  hireCharged: ['Asked for vehicles given out', 'money', 'up'], hirePaid: ['Paid for vehicles given out', 'money', 'up'], ticketMoney: ['Ticket money', 'money', 'up'], passengers: ['Passengers', 'count', 'up'], emptySeats: ['Empty seats', 'quantity', 'down'], cashCollected: ['Cash collected at the door', 'money', 'up'], cashForClients: ['Collected for clients', 'money', 'up'], cashShort: ['Cash missing', 'money', 'down'],
  made: ['Units made', 'quantity', 'up'], bought: ['Units received', 'quantity', 'up'], missing: ['Units missing', 'quantity', 'down'], damaged: ['Units damaged', 'quantity', 'down'], found: ['Units found', 'quantity', 'up'],
  missingValue: ['Missing, in money', 'money', 'down'], damagedValue: ['Damaged, in money', 'money', 'down'], foundValue: ['Found, in money', 'money', 'up'], extraMaterials: ['Material above the recipe', 'money', 'down'],
  unvalued: ['Units lost, cost unknown', 'quantity', 'down'],
} as const satisfies Record<string, readonly [string, Kind, 'up' | 'down']>;
/** How a figure is worked out, where its name doesn't say it all. */
const ABOUT: Partial<Record<keyof typeof MEASURES, string>> = {
  orderValue: 'The value of orders made in this period. Drafts and cancelled orders are left out.', discounts: 'How much less was asked than the product prices.', invoiced: 'What customers were invoiced in this period, paid or not.',
  paid: 'Payments recorded in this period, also for older invoices.', goodsCost: 'What the invoiced goods had cost you.', unknownCost: 'Invoiced goods without a cost price. The profit leaves them out.',
  profit: 'What was invoiced for goods, less what those goods cost you. A delivery nobody invoiced yet does not count. Goods without a cost price are left out, and so are costs like transport and salaries.', late: 'Delivered after the promised time.', failed: 'The driver was there, but the goods were not handed over.',
  orderProfit: 'The value of orders, less what those goods cost today. Goods without a cost price are left out, and so are costs like transport and salaries.',
  hireCharged: 'What the payment days in this period asked for. Days that were let off do not count.', hirePaid: 'What drivers and clients paid for vehicles in this period, also for older payment days.',
  ticketMoney: 'Tickets paid in this period, less what was paid back.', passengers: 'People who were on a bus that left in this period.', emptySeats: 'Seats nobody sat on, on buses that left in this period.',
  cashCollected: 'Collected on deliveries of this period, counted once it is in the office. Part of it belongs to your clients.', cashForClients: 'The part of that cash you pass on to your clients.', cashShort: 'Missing when the cash was counted, and not brought yet.',
  deliveryIncome: 'What customers pay for bringing goods and for waiting, as written down on the shipments that left in this period.', deliveryProfit: 'What customers pay for deliveries, less what those same deliveries cost. Deliveries without a price are left out, and so is servicing.',
  fuel: 'Litres on the fuel receipts that were checked.', waitingHours: 'How long vehicles stood at customers, as far as their positions show it.',
  missing: 'Units that counts and deliveries found less of than there should be.', damaged: 'Units written down as damaged.', found: 'Units that counts found more of than there should be.',
  missingValue: 'Units missing, at what they cost today. Products without a cost price are left out.', damagedValue: 'Units damaged, at what they cost today. Products without a cost price are left out.', foundValue: 'Units found, at what they cost today. Products without a cost price are left out.',
  extraMaterials: 'More material used than the recipes say, at cost. Below zero means less was used.', unvalued: 'Units lost of products without a cost price, so they are not in the money figures.',
};
export type Measure = keyof typeof MEASURES;
export const NAMES = Object.keys(MEASURES) as Measure[];

export type Figures = Partial<Record<Measure, number>>;
export type Row = { date: string } & Figures;
export type Unit = 'day' | 'week' | 'month' | 'quarter';
export type ListOf = 'products' | 'customers' | 'branches' | 'warehouses' | 'reasons';
export type TabKey = 'overview' | 'money' | 'sales' | 'stock' | 'fleet' | 'roads' | 'ahead' | 'processes' | 'alerts';
export interface Insight { key: string; tone: 'good' | 'warn' | 'bad' | 'info'; text: string; why: string; tab: TabKey }
export interface Overview {
  /** Everything recorded before this is in the figures. */
  upTo: string | null;
  /** The first day with any record. comparable: the period before lies wholly after it. */
  since: string | null; comparable: boolean;
  period: { from: string; to: string }; against: { from: string; to: string }; by: Unit; parts: ('sales' | 'deliveries' | 'costs' | 'stock')[];
  now: Figures; before: Figures; rows: Row[]; was: Row[]; lists: ListOf[]; insights: Insight[];
}
export type RankRow = { id: string; name: string; before: number } & Figures;
export interface Rank { of: ListOf; by: Measure | null; columns: Measure[]; total: number; data: RankRow[] }
export interface Trip {
  id: string; name: string; trips: number; delivered: number; failed: number; onTime: number; late: number; minutes: number | null; km: number | null; kmh: number | null; still: number | null;
  bestHour: number | null; bestMinutes: number | null; worstHour: number | null; worstMinutes: number | null; deliveryCosts?: number; service?: number; missing?: number; missingValue?: number;
}
export interface RoadPlace { lat: number; lng: number; latitude: number; longitude: number; passes: number; kmh: number; best: number; slow: number | null; slowHour: number; slowKmh: number; lost: number; area: string | null }
export interface Roads { areas: Trip[]; hours: { day: number; hour: number; kmh: number; passes: number }[]; places: RoadPlace[]; passes: number }
export interface Ahead {
  of?: Measure; history?: { date: string; value: number }[];
  forecast?: { enough: false; weeks: number; needed: number } | { enough: true; way: 'recent' | 'direction' | 'year'; offBy: number; triedOn: number; next: { date: string; value: number; low: number; high: number }[] };
  seasons: { wholeYear: boolean; months: { date: string; value: number }[]; weekdays: { day: number; value: number }[] } | null;
  runsOut: { id: string; name: string; unit: string; free: number; perWeek: number; days: number; runsOutOn: string | null }[] | null;
}

/** What every tab gets: the figures, and the filters as they go to the API. */
export interface TabProps { d: Overview; filters: Record<string, string>; open: (tab: TabKey) => void }

export const pct = (n: number) => `${Math.round(n * 100)}%`;
export const hourText = (h: number) => `${String(h).padStart(2, '0')}:00`;
/** Goods are sold by invoice where the business makes them; others are measured by their orders. */
export const salesOf = (d: Overview): Measure | null => (d.now.invoiced || d.before.invoiced ? 'invoiced' : d.now.orderValue !== undefined ? 'orderValue' : d.now.orders !== undefined ? 'orders' : null);

/** Losses in money, or in units while some lost goods have no cost price: money would then say too little. */
export const lossOf = (d: Overview): Measure => (d.now.missingValue !== undefined && !d.now.unvalued && !d.before.unvalued ? 'missingValue' : 'missing');

export function useFigure() {
  const cur = useSession().branding.currency;
  const say = (m: Measure, n: number) => (MEASURES[m][1] === 'money' ? money(n, cur) : num(Math.round(n * 100) / 100));
  return {
    say,
    /** Everything a StatCard needs for one figure. */
    card: (d: Overview, m: Measure) => {
      const c = d.comparable ? change(d.now[m], d.before[m]) : null;
      // Hardly anything before: "+15620%" says nothing.
      return { label: MEASURES[m][0], about: ABOUT[m], value: say(m, d.now[m] ?? 0), change: c !== null && Math.abs(c) > 999 ? null : c, goodWhen: MEASURES[m][2] as 'up' | 'down', hint: d.comparable ? `was ${say(m, d.before[m] ?? 0)}` : undefined };
    },
  };
}
