/** Number, money, date and change formatting in the business's currency and timezone. */

/** Money the API holds back from people who may not see it comes as null; phones and numbers come as dots. */
const HIDDEN = 'Hidden';
export const isHidden = (v: unknown) => typeof v === 'string' && v.includes('•');

export function money(n: number | null, currency = 'NGN') {
  if (n == null) return HIDDEN;
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency, notation: Math.abs(n) >= 1e7 ? 'compact' : 'standard', maximumFractionDigits: Math.abs(n) >= 1e7 ? 1 : 0 }).format(n);
}
/** Money to the kobo, for prices and invoice totals (money() rounds, for headline figures). */
export function exactMoney(n: number | null, currency = 'NGN') {
  if (n == null) return HIDDEN;
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency, minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }).format(n);
}
export function num(n: number) {
  return new Intl.NumberFormat('en-NG').format(n);
}
export function when(t: string, timeZone?: string) {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(new Date(t));
}
/** "14:20" */
export function clock(t: string, timeZone?: string) {
  return new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone }).format(new Date(t));
}
/** A plain date from the API (YYYY-MM-DD), which has no timezone. */
export function day(d: string) {
  // Some answers carry a full time (2026-12-26T00:00:00.000Z): only the date part counts.
  const date = new Date(`${String(d).slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? String(d) : new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(date);
}
/** A moment as a datetime-local input shows it (YYYY-MM-DDTHH:mm), in the business's timezone. */
export function toLocalInput(t: string, timeZone?: string) {
  return new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeStyle: 'short', timeZone }).format(new Date(t)).replace(' ', 'T');
}
/** The other way: what was typed in a datetime-local input, read in the business's timezone. */
export function fromLocalInput(v: string, timeZone?: string) {
  const asUtc = Date.parse(`${v}:00Z`);
  const offset = Date.parse(`${toLocalInput(new Date(asUtc).toISOString(), timeZone)}:00Z`) - asUtc;
  return new Date(asUtc - offset).toISOString();
}
/** A change in stock with its sign: "+5", "-3". */
export function signed(n: number) {
  return `${n > 0 ? '+' : ''}${num(n)}`;
}
/** Today in the business's timezone, as YYYY-MM-DD. */
export function todayIn(timeZone?: string) {
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone }).format(new Date());
}
export function ago(t: string) {
  const s = (Date.now() - new Date(t).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
/** % change from before to now; null when there is nothing to compare with. */
export function change(now: number | null | undefined, before: number | null | undefined) {
  if (now == null || before == null || before === 0) return null;
  return Math.round(((now - before) / before) * 100);
}
export const words = (s: string) => s === 'on_trip' ? 'On the road' : s.replace(/[._]/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** The same-length period just before from..to (for "vs previous period"). */
export function previous(from: string, to: string) {
  const day = 86_400_000;
  const f = new Date(from + 'T00:00:00Z').getTime();
  const t = new Date(to + 'T00:00:00Z').getTime();
  const len = t - f + day;
  return { from: new Date(f - len).toISOString().slice(0, 10), to: new Date(f - day).toISOString().slice(0, 10) };
}
/** today minus n days, as YYYY-MM-DD */
export function daysBack(n: number) {
  return new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
}
/** An address on one line: "Main shop: 14 Allen Avenue, Ikeja, Lagos". */
export function addressLine(a: { label?: string | null; line1?: string | null; line2?: string | null; city?: string | null; state?: string | null }) {
  const place = [a.line1, a.line2, a.city, a.state].filter(Boolean).join(', ');
  return a.label ? `${a.label}: ${place}` : place;
}
