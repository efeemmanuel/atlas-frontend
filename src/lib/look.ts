/** The theme and 3D pack on show right now, also while someone is only trying one on the Appearance page. */
'use client';
import { useSyncExternalStore } from 'react';
import { ScenePack, Theme } from './appearance';

function watch(changed: () => void) {
  const seen = new MutationObserver(changed);
  seen.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-pack'] });
  return () => seen.disconnect();
}

export function useLook() {
  const theme = useSyncExternalStore(watch, () => document.documentElement.dataset.theme ?? 'glass', () => 'glass') as Theme;
  const pack = useSyncExternalStore(watch, () => document.documentElement.dataset.pack ?? 'city', () => 'city') as ScenePack;
  return { theme, pack };
}

/** At least this wide. 768: wider than a phone. */
export const useWide = (from = 768) =>
  useSyncExternalStore(
    (f) => {
      const m = matchMedia(`(min-width: ${from}px)`);
      m.addEventListener('change', f);
      return () => m.removeEventListener('change', f);
    },
    () => matchMedia(`(min-width: ${from}px)`).matches,
    () => false,
  );
