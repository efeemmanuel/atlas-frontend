/**
 * For pages a rider needs without network (/r/... and /d/...). Uses no session.
 *   useOffline   starts public/sw.js, which keeps the page itself and sends what waits
 *   useSaved     what the API said last, kept on this phone, with the time
 *   sendOrKeep   sends an answer now; without network it is kept here and sent later, with the time it really happened
 *   useKept      what still waits, or was refused
 */
'use client';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { api, ApiError } from './api';

export interface Kept { id: string; path: string; body: object; label: string; at: number; /** Atlas said no: somebody has to look at it. */ problem?: string }

const PATIENCE = 20_000;
/** Not reached at all, or nobody behind the door. A "no" from Atlas is not this. */
export const noNetwork = (e: unknown) => !(e instanceof ApiError) || [408, 502, 503, 504].includes(e.status);
/** A bad network often says nothing for minutes: after 20 seconds it counts as none. */
const inTime = <T,>(work: Promise<T>) => Promise.race([work, new Promise<T>((_, no) => setTimeout(() => no(new TypeError('No answer')), PATIENCE))]);
const SAY = 'No network. Try again when you have some.';

// ---------------------------------------------------------------- the phone's own database (sw.js uses the same one)
const db = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('atlas', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('outbox', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
async function ask<T>(mode: IDBTransactionMode, what: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const d = await db();
  try {
    return await new Promise<T>((ok, no) => {
      const t = d.transaction('outbox', mode), r = what(t.objectStore('outbox'));
      t.oncomplete = () => ok(r.result as T);
      t.onerror = t.onabort = () => no(t.error);
    });
  } finally {
    d.close();
  }
}

const worker = async () => (await navigator.serviceWorker?.getRegistration())?.active ?? null;
const sendNow = async () => (await worker())?.postMessage({ send: true });
const changed = () => window.dispatchEvent(new Event('atlas-outbox'));

/** The key in the address, read by the browser itself: Next's useParams asks the server for it first, which fails without network. Empty on the server. */
export const useToken = () => useSyncExternalStore(() => () => {}, () => location.pathname.split('/')[2] ?? '', () => '');

/** `to` is /r/ or /d/: the only pages it looks after. While developing, files change under the same name, so there it stays off. */
export function useOffline(to: '/r/' | '/d/') {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    const start = async () => {
      await navigator.serviceWorker.register('/sw.js', { scope: to });
      const { active } = await navigator.serviceWorker.ready;
      active?.postMessage({ keep: [location.origin + location.pathname, ...performance.getEntriesByType('resource').map((x) => x.name)] });
      active?.postMessage({ send: true });
      void navigator.storage?.persist?.();
    };
    start().catch(() => null);
  }, [to]);
}

/** Straight to Atlas, or kept on this phone. `ref` is the number of this one answer, so it can never count twice. */
export async function sendOrKeep<T>(ref: string, path: string, body: object, label: string, mayKeep: () => void = () => {}): Promise<{ kept: true } | { kept: false; answer: T }> {
  try {
    if (navigator.onLine === false) throw new TypeError('No network');
    return { kept: false, answer: await inTime(api<T>(path, { method: 'POST', body: { ...body, ref } })) };
  } catch (e) {
    if (!noNetwork(e)) throw e;
    if (!(await worker())) throw new Error(SAY);
    mayKeep();
    await ask('readwrite', (s) => s.put({ id: ref, path, body, label, at: Date.now() } satisfies Kept));
    // Where the browser can, it goes out even when this page is closed.
    await navigator.serviceWorker.getRegistration().then((r) => (r as unknown as { sync?: { register(tag: string): Promise<void> } })?.sync?.register('outbox')).catch(() => null);
    changed();
    return { kept: true };
  }
}

/** What waits on this phone. Tries to send it whenever there may be network again. */
export function useKept(onSent: () => void) {
  const [kept, setKept] = useState<Kept[]>([]);
  const look = useCallback(() => ask<Kept[]>('readonly', (s) => s.getAll()).then((all) => setKept(all.sort((a, b) => a.at - b.at)), () => null), []);
  useEffect(() => {
    void look();
    const sent = (e: MessageEvent) => { if (e.data === 'outbox') { void look(); onSent(); } };
    navigator.serviceWorker?.addEventListener('message', sent);
    window.addEventListener('atlas-outbox', look);
    window.addEventListener('online', sendNow);
    document.addEventListener('visibilitychange', sendNow);
    return () => {
      navigator.serviceWorker?.removeEventListener('message', sent);
      window.removeEventListener('atlas-outbox', look);
      window.removeEventListener('online', sendNow);
      document.removeEventListener('visibilitychange', sendNow);
    };
  }, [look, onSent]);
  const waits = kept.some((k) => !k.problem);
  useEffect(() => {
    if (!waits) return;
    const t = setInterval(sendNow, 15_000);
    return () => clearInterval(t);
  }, [waits]);
  const again = async (k: Kept) => { await ask('readwrite', (s) => s.put({ ...k, problem: undefined })); changed(); await sendNow(); };
  const drop = async (k: Kept) => { await ask('readwrite', (s) => s.delete(k.id)); changed(); };
  return { kept, again, drop };
}

/** The last answer of the API, from this phone when there is no network. Asks again every minute, and as soon as the network is back. */
export function useSaved<T>(path: string) {
  const key = `atlas.saved.${path}`;
  const [got, setGot] = useState<{ data: T; at: number; fresh: boolean }>();
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    if (path.endsWith('/')) return; // the address isn't read yet
    try {
      const data = await inTime(api<T>(path)), at = Date.now();
      try { localStorage.setItem(key, JSON.stringify({ data, at })); } catch { /* the phone is full: it still works with network */ }
      setGot({ data, at, fresh: true });
      setError('');
    } catch (e) {
      if (!noNetwork(e)) {
        // Closed or changed: nobody should go on reading the old one here.
        localStorage.removeItem(key);
        setGot(undefined);
        return setError((e as Error).message);
      }
      const old = localStorage.getItem(key);
      if (old) setGot({ ...JSON.parse(old), fresh: false });
      else setError('No network, and this phone has not opened this page before. Try again when you have some.');
    }
  }, [key, path]);
  useEffect(() => {
    const now = () => { if (!document.hidden) void reload(); };
    queueMicrotask(now);
    const t = setInterval(now, 60_000);
    window.addEventListener('online', now);
    window.addEventListener('offline', now);
    document.addEventListener('visibilitychange', now);
    return () => {
      clearInterval(t);
      window.removeEventListener('online', now);
      window.removeEventListener('offline', now);
      document.removeEventListener('visibilitychange', now);
    };
  }, [reload]);
  return { got, error, reload };
}
