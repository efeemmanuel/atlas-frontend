/** Lists as a table or as tiles: what the person chose on this device, or else what the theme starts with. */
'use client';
import { useSyncExternalStore } from 'react';
import { useLook } from './look';

export type ListView = 'table' | 'tiles';
const KEY = 'atlas.list-view';
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};

export function useListView() {
  const chosen = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY), () => null) as ListView | null;
  const { theme } = useLook();
  return chosen ?? (theme === 'command' ? 'tiles' : 'table');
}
export function setListView(v: ListView) {
  localStorage.setItem(KEY, v);
  listeners.forEach((f) => f());
}
