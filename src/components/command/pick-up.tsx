/**
 * Picking a card up with the mouse and dropping it on something marked data-drop="<id>" (a list row or a map pin).
 * On touch screens the list has to scroll, so there the card's button does the same.
 */
'use client';
import { PointerEvent as ReactPointerEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export function usePickUp<T>(onDrop: (item: T, target: string) => void) {
  const [held, setHeld] = useState<{ item: T; x: number; y: number; over: string | null } | null>(null);
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);

  const pick = (item: T) => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || e.pointerType === 'touch' || (e.target as HTMLElement).closest('button, a')) return;
    const from = { x: e.clientX, y: e.clientY };
    let over: string | null = null;
    let moving = false;
    const move = (m: PointerEvent) => {
      if (!moving && Math.hypot(m.clientX - from.x, m.clientY - from.y) < 6) return;
      moving = true;
      over = document.elementFromPoint(m.clientX, m.clientY)?.closest<HTMLElement>('[data-drop]')?.dataset.drop ?? null;
      setHeld({ item, x: m.clientX, y: m.clientY, over });
    };
    const end = () => {
      stop.current = undefined;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('keydown', key);
      setHeld(null);
    };
    const up = () => {
      end();
      if (moving && over) onDrop(item, over);
    };
    const key = (k: KeyboardEvent) => k.key === 'Escape' && end();
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', end);
    window.addEventListener('keydown', key);
    stop.current = end;
  };
  return { held, pick };
}

/** What is being carried, beside the pointer. */
export function Held({ x, y, ready, children }: { x: number; y: number; ready: boolean; children: ReactNode }) {
  return createPortal(
    <div aria-hidden className={`panel solid pointer-events-none fixed z-[70] flex items-center gap-2 px-3 py-2 text-sm font-medium text-fg shadow-2xl ${ready ? 'ring-2 ring-brand' : ''}`} style={{ left: x + 12, top: y + 12 }}>
      {children}
    </div>,
    document.body,
  );
}
