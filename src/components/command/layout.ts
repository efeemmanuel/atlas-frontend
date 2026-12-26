/** Where the command center's panels sit: how it starts, and what people save. */
'use client';
import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { Place, remove, tidy } from '@/lib/board';

export type PanelId = 'map' | 'attention' | 'vehicles' | 'numbers' | 'waiting' | 'next' | 'alerts' | 'drivers';
const at = (id: PanelId, x: number, y: number, w: number, h: number): Place => ({ id, x, y, w, h });

const STANDARD: Place[] = [at('map', 0, 0, 16, 13), at('numbers', 0, 13, 16, 3), at('attention', 16, 0, 8, 6), at('vehicles', 16, 6, 8, 5), at('waiting', 16, 11, 8, 5)];

/** My layout of this screen, or the business's starting one, or Atlas's. Changes are saved by themselves. */
export function useLayout(allowed: PanelId[]) {
  const toast = useToast();
  const [saved, setSaved] = useState<{ mine: Place[] | null; start: Place[] | null }>();
  const waiting = useRef<{ timer: ReturnType<typeof setTimeout>; send: () => void }>(undefined);

  useEffect(() => {
    let current = true;
    api<{ mine: Place[] | null; start: Place[] | null }>(`/layouts/command-center`).then((r) => current && setSaved(r), () => current && setSaved({ mine: null, start: null }));
    return () => {
      current = false;
      if (waiting.current) {
        clearTimeout(waiting.current.timer);
        waiting.current.send();
      }
    };
  }, []);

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
  const base = (saved?.mine ?? saved?.start ?? STANDARD).map(tidy);
  const places = base.reduce((all, p) => (allowed.includes(p.id as PanelId) ? all : remove(all, p.id)), base);

  return {
    ready: !!saved,
    places,
    changed: !!saved?.mine,
    hasStart: !!saved?.start,
    set(next: Place[]) {
      setSaved((s) => ({ start: s?.start ?? null, mine: next }));
      hold(() => api(`/layouts/command-center`, { method: 'PUT', body: { panels: next } }));
    },
    reset() {
      setSaved((s) => ({ start: s?.start ?? null, mine: null }));
      hold(() => api(`/layouts/command-center`, { method: 'DELETE' }));
    },
    /** For everyone who hasn't arranged their own. */
    async makeStart() {
      await api(`/layouts/command-center/start`, { method: 'PUT', body: { panels: places } });
      setSaved((s) => ({ mine: s?.mine ?? null, start: places }));
    },
    async clearStart() {
      await api(`/layouts/command-center/start`, { method: 'DELETE' });
      setSaved((s) => ({ mine: s?.mine ?? null, start: null }));
    },
  };
}
