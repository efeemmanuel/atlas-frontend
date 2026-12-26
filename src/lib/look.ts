/** At least this wide. 768: wider than a phone. */
'use client';
import { useSyncExternalStore } from 'react';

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
