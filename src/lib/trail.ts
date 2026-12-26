/**
 * The way somebody came, in this tab: a record opened from another one goes back to that one, not to a fixed list.
 * The page before this one is the one to go back to; going there takes this one off again.
 */
'use client';
import { useSyncExternalStore } from 'react';

interface Step { path: string; url: string; title: string }
const KEY = 'atlas.trail', MOST = 30;
let trail: Step[] | null = null;
const heard = new Set<() => void>();
const read = (): Step[] => {
  if (trail) return trail;
  try { trail = JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as Step[]; } catch { trail = []; }
  return trail;
};
function keep(next: Step[]) {
  trail = next.slice(-MOST);
  try { sessionStorage.setItem(KEY, JSON.stringify(trail)); } catch { /* it still works until the tab is loaded again */ }
  heard.forEach((f) => f());
}

export function walk(path: string, url: string) {
  const t = read(), last = t.at(-1), before = t.at(-2);
  if (last?.path === path) { if (last.url !== url) keep([...t.slice(0, -1), { ...last, url }]); } // another filter or tab of the same page
  else if (before?.path === path) keep([...t.slice(0, -2), { ...before, url }]);
  else keep([...t, { path, url, title: '' }]);
}
/** A form that was filled in is not a place to go back to. */
const FORM = /\/(new|edit|paste|import|give-in)$/;
export function nameHere(title: string) {
  const t = read(), last = t.at(-1);
  if (last && last.title !== title && last.path === location.pathname) keep([...t.slice(0, -1), { ...last, title }]);
}

let was: Step | null = null;
const previous = () => {
  const found = read().slice(0, -1).findLast((x) => !FORM.test(x.path) && x.title) ?? null;
  return (was = found && was && found.url === was.url && found.title === was.title ? was : found);
};
/** The page they came from, with its name. Null: they opened this one directly. */
export const useCameFrom = () => useSyncExternalStore((f) => { heard.add(f); return () => heard.delete(f); }, previous, () => null);

/** The browser's own Back keeps the place on the page; it is used when that really is the page meant. */
export function browserGoesTo(url: string) {
  const n = (window as unknown as { navigation?: { currentEntry: { index: number } | null; entries: () => { url: string | null }[] } }).navigation;
  const e = n?.currentEntry && n.entries()[n.currentEntry.index - 1];
  return !!e?.url && new URL(e.url).pathname + new URL(e.url).search === url;
}
