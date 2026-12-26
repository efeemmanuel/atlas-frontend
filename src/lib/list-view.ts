/** Lists as a table or as tiles: what the person chose on this device, or else a table. */
'use client';
import { useSyncExternalStore } from 'react';

export type ListView = 'table' | 'tiles';
const KEY = 'atlas.list-view';
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};

export function useListView() {
  const chosen = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY), () => null) as ListView | null;
  return chosen ?? 'table';
}
export function setListView(v: ListView) {
  localStorage.setItem(KEY, v);
  listeners.forEach((f) => f());
}
