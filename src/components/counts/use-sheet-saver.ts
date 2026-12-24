/**
 * Saves cells of a count sheet by itself, a moment after typing stops. What isn't saved yet is also kept in this browser, so a lost
 * connection or a closed tab in the warehouse loses nothing: it goes out when the sheet is opened again or the network is back.
 */
'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import type { Totals } from './types';

export interface Cell { counted: number | null; note: string | null }
type Cells = Record<string, Cell>;

const read = (key: string): Cells => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}');
  } catch {
    return {};
  }
};

/** `known`: the lines still on the sheet; a kept cell of any other is dropped. */
export function useSheetSaver(countId: string, userId: string, known: string[], onSaved: (cells: Cells, totals: Totals) => void) {
  const key = `atlas.count.${userId}.${countId}`;
  const [kept] = useState<Cells>(() => (typeof window === 'undefined' ? {} : Object.fromEntries(Object.entries(read(key)).filter(([id]) => known.includes(id)))));
  const waiting = useRef<Cells>(kept);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const running = useRef<Promise<boolean> | null>(null);
  const saved = useRef(onSaved);
  const [state, setState] = useState<'saved' | 'waiting' | 'saving' | 'failed'>(Object.keys(kept).length ? 'waiting' : 'saved');
  const [error, setError] = useState('');
  useEffect(() => { saved.current = onSaved; });

  const keep = useCallback(() => {
    try {
      if (Object.keys(waiting.current).length) localStorage.setItem(key, JSON.stringify(waiting.current));
      else localStorage.removeItem(key);
    } catch { /* private browsing or a full disk: saving still works, only this safety net doesn't */ }
  }, [key]);

  /** Sends everything that waits. True when all of it is safe with Atlas. */
  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    if (running.current) await running.current;
    const all = Object.entries(waiting.current);
    if (!all.length) return true;
    const work = (async () => {
      setState('saving');
      try {
        for (let i = 0; i < all.length; i += 500) {
          const part = all.slice(i, i + 500);
          const r = await api<{ totals: Totals }>(`/stock-counts/${countId}/lines`, { method: 'PUT', body: { lines: part.map(([id, c]) => ({ id, ...c })) } });
          for (const [id, c] of part) if (waiting.current[id] === c) delete waiting.current[id];
          saved.current(Object.fromEntries(part), r.totals);
        }
        setError('');
        return true;
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'No connection. What you typed is kept on this device and goes out as soon as you are back online.');
        return false;
      } finally {
        keep();
      }
    })();
    running.current = work;
    const ok = await work;
    running.current = null;
    setState(!ok ? 'failed' : Object.keys(waiting.current).length ? 'waiting' : 'saved');
    return ok && !Object.keys(waiting.current).length;
  }, [countId, keep]);

  const put = useCallback((cells: Cells) => {
    Object.assign(waiting.current, cells);
    keep();
    setState((s) => (s === 'saving' ? s : 'waiting'));
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 700);
  }, [flush, keep]);

  useEffect(() => {
    // Whatever was kept from last time goes out first; and again when the network is back.
    if (Object.keys(waiting.current).length) timer.current = setTimeout(flush, 0);
    window.addEventListener('online', flush);
    return () => {
      window.removeEventListener('online', flush);
      void flush();
    };
  }, [flush]);

  return { kept, state, error, put, flush };
}
