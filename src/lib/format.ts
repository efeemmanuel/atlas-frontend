/** Number, money, date and change formatting in the business's currency and timezone. */
export function money(n: number, currency = 'NGN') {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency, notation: Math.abs(n) >= 1e7 ? 'compact' : 'standard', maximumFractionDigits: Math.abs(n) >= 1e7 ? 1 : 0 }).format(n);
}
export function num(n: number) {
  return new Intl.NumberFormat('en-NG').format(n);
}
export function when(t: string, timeZone?: string) {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(new Date(t));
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
export const words = (s: string) => s.replace(/[._]/g, ' ').replace(/^./, (c) => c.toUpperCase());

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
