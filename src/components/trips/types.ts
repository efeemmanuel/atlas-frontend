/** One trip as the API returns it: before it leaves, on the road, and back. Null = not for this person, or not used by this business. */
export interface CheckItem { name: string; must: boolean; ok: boolean }
export interface Check { items: CheckItem[]; passed: boolean; note: string | null; byName: string | null; byUser: string | null; at: string; shipmentId: string; releasedAt: string | null; releasedNote: string | null; releasedName: string | null }
export interface Seal { id: string; number: string; photoId: string | null; at: string; byName: string | null; openedAt: string | null; foundNumber: string | null; whole: boolean | null }
export interface MoneyEntry {
  id: string; kind: 'given' | 'spent' | 'back'; status: 'waiting' | 'counted' | 'refused' | 'undone'; amount: number; type: string | null; litres: number | null; photoId: string | null; note: string | null;
  byName: string | null; byUser: string | null; mine: boolean; decidedName: string | null; decidedNote: string | null; at: string;
}
export interface Sums { given: number; spent: number; back: number; waiting: number; left: number }
export interface Fuel {
  litres: number | null; km: number | null; kmFrom: 'odometer' | 'route' | 'positions' | null; perLitre: number | null; perLitreFrom: 'vehicle' | 'learned' | null; expected: number | null;
  verdict: 'fine' | 'high' | 'unknown'; missing: ('km' | 'litres' | 'perLitre')[]; start: number | null; end: number | null;
}
export interface Trip {
  currency: string; driver: string | null; truck: boolean; before: boolean; left: boolean; ended: boolean; shipments: number; onRoute: boolean;
  check: { on: boolean; items: { name: string; must: boolean }[]; last: Check | null } | null;
  seals: { on: boolean; list: Seal[] } | null;
  money: (Sums & { entries: MoneyEntry[] }) | null;
  fuel: Fuel | null;
  waiting: { minutes: number; free: number; over: number; price: number | null; suggested: number | null; charged: number | null; stops: { from: string; until: string | null; minutes: number }[] } | null;
  result: { earned: number | null; waiting: number | null; cost: number; profit: number | null; unpriced: number } | null;
  charge: number | null;
  you: { check: boolean; release: boolean; seal: boolean; money: boolean; own: boolean; read: boolean; price: boolean };
}
/** The driver's part of it, on their link. */
export interface DriverTrip {
  number: string; status: string; currency: string; business: string; before: boolean; ended: boolean;
  check: { items: { name: string; must: boolean }[]; done: boolean; failed: string | null } | null;
  seal: { number: string | null } | null;
  odometer: { start: number | null; end: number | null } | null;
  money: (Sums & { entries: Pick<MoneyEntry, 'id' | 'kind' | 'status' | 'amount' | 'type' | 'litres' | 'note' | 'decidedNote' | 'at'>[]; types: CostKind[] }) | null;
}
export interface CostKind { id: string; name: string; fuel: boolean }
/** As the API decides it: a receipt for fuel needs litres. */
export const isFuel = (name: string) => /fuel|diesel|petrol|gas/i.test(name);
/** "2 h 10 min" */
export const span = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
