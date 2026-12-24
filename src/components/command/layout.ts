/** Where the command center's panels sit: what each theme starts with, and what people save. */
'use client';
import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { Theme } from '@/lib/appearance';
import { BoardKind, Place, remove, tidy } from '@/lib/board';

export type PanelId = 'map' | 'vehicles' | 'numbers' | 'waiting' | 'late' | 'alerts' | 'drivers';
const at = (id: PanelId, x: number, y: number, w: number, h: number): Place => ({ id, x, y, w, h });

/** Each theme has its own command center: panels side by side, or floating over a map that fills the screen. */
export const LAYOUTS: Record<Theme, { kind: BoardKind; places: Place[] }> = {
  glass: { kind: 'tiled', places: [at('map', 0, 0, 16, 13), at('numbers', 0, 13, 16, 3), at('vehicles', 16, 0, 8, 9), at('waiting', 16, 9, 8, 7)] },
  clean: { kind: 'tiled', places: [at('vehicles', 0, 0, 8, 10), at('waiting', 0, 10, 8, 6), at('numbers', 8, 0, 16, 3), at('map', 8, 3, 16, 13)] },
  midnight: { kind: 'tiled', places: [at('vehicles', 0, 0, 6, 16), at('map', 6, 0, 12, 13), at('numbers', 6, 13, 12, 3), at('waiting', 18, 0, 6, 8), at('late', 18, 8, 6, 8)] },
  command: { kind: 'floating', places: [at('vehicles', 18, 0, 6, 14), at('waiting', 0, 0, 6, 9), at('numbers', 6, 0, 12, 3)] },
  tower: { kind: 'floating', places: [at('vehicles', 0, 0, 6, 13), at('numbers', 6, 0, 12, 3), at('waiting', 18, 0, 6, 8), at('alerts', 18, 8, 6, 7)] },
};
/** Where a floating panel appears when it's added. */
export const USUAL: Record<PanelId, Place> = {
  map: at('map', 6, 4, 12, 8),
  vehicles: at('vehicles', 0, 0, 6, 13),
  numbers: at('numbers', 6, 0, 12, 3),
  waiting: at('waiting', 18, 0, 6, 8),
  late: at('late', 6, 9, 6, 6),
  alerts: at('alerts', 18, 8, 6, 7),
  drivers: at('drivers', 12, 9, 6, 6),
};

/** My layout of this screen, or the business's starting one, or the theme's. Changes are saved by themselves. */
export function useLayout(theme: Theme, allowed: PanelId[]) {
  const screen = `command-center-${theme}`;
  const { kind, places: standard } = LAYOUTS[theme];
  const toast = useToast();
  const [saved, setSaved] = useState<{ mine: Place[] | null; start: Place[] | null }>();
  const waiting = useRef<{ timer: ReturnType<typeof setTimeout>; send: () => void }>(undefined);

  useEffect(() => {
    let current = true;
    api<{ mine: Place[] | null; start: Place[] | null }>(`/layouts/${screen}`).then((r) => current && setSaved(r), () => current && setSaved({ mine: null, start: null }));
    return () => {
      current = false;
      if (waiting.current) {
        clearTimeout(waiting.current.timer);
        waiting.current.send();
      }
    };
  }, [screen]);

  // A platform admin who may only look can still move things about; it just isn't kept.
  const failed = (e: unknown) => {
    if ((e as ApiError).code !== 'LOOK_ONLY') toast((e as Error).message, 'bad');
  };
  const hold = (work: () => Promise<unknown>) => {
    if (waiting.current) clearTimeout(waiting.current.timer);
    const send = () => {
      waiting.current = undefined;
      work().catch(failed);
    };
    waiting.current = { send, timer: setTimeout(send, 600) };
  };

  // Panels this person may not see (or that no longer exist) leave their room to the others.
  const base = (saved?.mine ?? saved?.start ?? standard).map(tidy);
  const places = base.reduce((all, p) => (allowed.includes(p.id as PanelId) ? all : remove(all, kind, p.id)), base);

  return {
    kind,
    ready: !!saved,
    places,
    changed: !!saved?.mine,
    hasStart: !!saved?.start,
    set(next: Place[]) {
      setSaved((s) => ({ start: s?.start ?? null, mine: next }));
      hold(() => api(`/layouts/${screen}`, { method: 'PUT', body: { panels: next } }));
    },
    reset() {
      setSaved((s) => ({ start: s?.start ?? null, mine: null }));
      hold(() => api(`/layouts/${screen}`, { method: 'DELETE' }));
    },
    /** For everyone who hasn't arranged their own. */
    async makeStart() {
      await api(`/layouts/${screen}/start`, { method: 'PUT', body: { panels: places } });
      setSaved((s) => ({ mine: s?.mine ?? null, start: places }));
    },
    async clearStart() {
      await api(`/layouts/${screen}/start`, { method: 'DELETE' });
      setSaved((s) => ({ mine: s?.mine ?? null, start: null }));
    },
  };
}
