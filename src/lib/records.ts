/** small hooks shared by the list screens (products, customers, locations, orders). */
'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ChangeEvent, useCallback, useEffect, useState } from 'react';
import { api } from './api';

/** The value once it has stopped changing for a moment (so typing doesn't call the API per letter). */
export function useDebounced<T>(value: T, ms = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

const query = (params: Record<string, string>) => new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();

/** One page of a list. Empty filters are left out; changing any filter goes back to page 1. */
export function useList<T>(path: string, filters: Record<string, string>, limit = 20) {
  const q = query(filters);
  const [at, setAt] = useState({ q, page: 1 });
  if (at.q !== q) setAt({ q, page: 1 });
  const page = at.q === q ? at.page : 1;
  const url = `${path}?${query({ ...filters, page: String(page), limit: String(limit) })}`;
  const [version, setVersion] = useState(0);
  const [got, setGot] = useState<{ url: string; data?: T[]; total: number; error: string }>();

  useEffect(() => {
    let current = true;
    api(url)
      .then((r) => current && setGot({ url, data: r.data, total: r.total, error: '' }))
      .catch((e) => current && setGot({ url, total: 0, error: e.message }));
    return () => {
      current = false;
    };
  }, [url, version]);

  const ready = got?.url === url ? got : undefined;
  return {
    rows: ready?.data,
    total: ready?.total ?? 0,
    error: ready?.error ?? '',
    loading: !ready,
    page,
    limit,
    setPage: (p: number) => setAt({ q, page: p }),
    reload: useCallback(() => setVersion((v) => v + 1), []),
  };
}

/**
 * Records by ID, for showing names where the API only sends IDs. A few are fetched one by one;
 * more than that takes the first 100 in one call, then only the ones still missing (the API limits requests).
 * An ID maps to null when the user can't see that record.
 */
export function useRecords<T extends { id: string }>(path: string, ids: (string | null | undefined)[]) {
  const [got, setGot] = useState<Record<string, T | null>>({});
  const [listed, setListed] = useState(false);
  const missing = [...new Set(ids)].filter((id) => id && !(id in got)).sort().join(',');

  useEffect(() => {
    if (!missing) return;
    let current = true;
    const want = missing.split(',');
    const load: Promise<Record<string, T | null>> = listed || want.length <= 5
      ? Promise.all(want.map((id) => api<T>(`${path}/${id}`).then((r) => [id, r] as const, () => [id, null] as const))).then(Object.fromEntries)
      : api<{ data: T[] }>(`${path}?limit=100`).then((r) => Object.fromEntries(r.data.map((x) => [x.id, x])), () => Object.fromEntries(want.map((id) => [id, null])));
    load.then((more) => {
      if (!current) return;
      setGot((g) => ({ ...g, ...more }));
      setListed(true);
    });
    return () => {
      current = false;
    };
  }, [path, missing, listed]);

  return got;
}

/** For lists whose records open in a drawer: an address ending in ?open=<id> opens that record, then clears itself. */
export function useOpenFromAddress<T>(path: string, open: (record: T) => void, failed: (message: string) => void, /** For `?open=new`. */ add?: () => void) {
  const id = useSearchParams().get('open');
  const router = useRouter();
  const page = usePathname();
  useEffect(() => {
    if (!id) return;
    let current = true;
    (id === 'new' ? Promise.resolve().then(() => current && add?.()) : api<T>(`${path}/${id}`).then((r) => current && open(r), (e) => current && failed(e.message))).then(() => current && router.replace(page));
    return () => {
      current = false;
    };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Asks the API to work something out again a moment after the question changed. The last answer stays while a new one is on its way. */
export function useWorkedOut<T>(path: string, body: object | null) {
  const key = body && JSON.stringify(body);
  const [got, setGot] = useState<{ key: string; data?: T; error: string }>();
  useEffect(() => {
    if (!key) return;
    let current = true;
    const t = setTimeout(() => api<T>(path, { method: 'POST', body: JSON.parse(key) }).then(
      (data) => current && setGot({ key, data, error: '' }),
      (e) => current && setGot({ key, error: e.message }),
    ), 350);
    return () => { current = false; clearTimeout(t); };
  }, [path, key]);
  return { data: key ? got?.data : undefined, error: key ? (got?.error ?? '') : '', busy: !!key && got?.key !== key };
}

/** Form values, whether they changed, and bind('name') for Input, Select and Textarea. */
export function useForm<T extends object>(initial: T) {
  const [start] = useState(initial);
  const [f, setF] = useState(initial);
  const set = (changes: Partial<T>) => setF((v) => ({ ...v, ...changes }));
  const bind = (key: keyof T) => ({
    value: f[key] as string,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => set({ [key]: e.target.value } as unknown as Partial<T>),
  });
  return { f, set, bind, dirty: JSON.stringify(f) !== JSON.stringify(start) };
}

/** Runs a save: busy while it runs, and keeps the API's message if it fails. */
export function useSave() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }
  return { busy, error, setError, run };
}

/** Blank inputs are sent as null, which clears the field. */
export const text = (v: string) => v.trim() || null;
export const number = (v: string) => (v.trim() === '' ? null : Number(v));
