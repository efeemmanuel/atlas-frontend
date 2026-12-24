/**
 * Board: panels people arrange themselves. Drag a panel by its title, resize it by its corner, hide it from its menu.
 * The same is in each panel's menu, and the arrow keys on a title move it (with Shift: resize it), so nothing needs a mouse.
 * The grid and its rules are in src/lib/board.ts. `back` is what floating panels lie over, e.g. a map.
 */
'use client';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, EllipsisVertical, EyeOff, Maximize2, Minimize2 } from 'lucide-react';
import { KeyboardEvent, PointerEvent, ReactNode, useRef, useState } from 'react';
import { BoardKind, COLS, move, nudge, Place, remove, resize, ROWS, toFront } from '@/lib/board';
import { Menu, MenuItem } from './overlay';

export interface BoardPanel {
  id: string;
  title: string;
  icon?: ReactNode;
  /** Beside the title, e.g. a count. */
  badge?: ReactNode;
  body: ReactNode;
}

interface Drag { id: string; how: 'move' | 'size'; fromX: number; fromY: number; dx: number; dy: number; x: number; y: number }

export function Board({ kind, panels, places, onChange, back }: { kind: BoardKind; panels: BoardPanel[]; places: Place[]; onChange: (places: Place[]) => void; back?: ReactNode }) {
  const grid = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const cell = () => {
    const r = grid.current!.getBoundingClientRect();
    return { r, cw: r.width / COLS, ch: r.height / ROWS };
  };

  /** The layout as it would be if the pointer let go now. */
  const after = (d: Drag): Place[] => {
    const { r, cw, ch } = cell();
    const p = places.find((x) => x.id === d.id)!;
    if (d.how === 'size') return resize(places, kind, d.id, p.w + d.dx / cw, p.h + d.dy / ch);
    return move(places, kind, d.id, p.x + d.dx / cw, p.y + d.dy / ch, { x: (d.x - r.left) / cw, y: (d.y - r.top) / ch });
  };
  const [preview, setPreview] = useState<Place[] | null>(null);
  const shown = drag?.how === 'size' && preview ? preview : places;

  const start = (id: string, how: Drag['how']) => (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('[data-no-drag]')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (kind === 'floating' && places.at(-1)?.id !== id) onChange(toFront(places, id));
    setDrag({ id, how, fromX: e.clientX, fromY: e.clientY, dx: 0, dy: 0, x: e.clientX, y: e.clientY });
  };
  const follow = (e: PointerEvent) => {
    if (!drag) return;
    const next = { ...drag, dx: e.clientX - drag.fromX, dy: e.clientY - drag.fromY, x: e.clientX, y: e.clientY };
    setDrag(next);
    setPreview(after(next));
  };
  const drop = () => {
    if (drag && preview && Math.abs(drag.dx) + Math.abs(drag.dy) > 4) onChange(preview);
    setDrag(null);
    setPreview(null);
  };
  const cancel = () => {
    setDrag(null);
    setPreview(null);
  };
  const hold = (id: string, how: Drag['how']) => ({ onPointerDown: start(id, how), onPointerMove: follow, onPointerUp: drop, onPointerCancel: cancel });

  const keys = (id: string) => (e: KeyboardEvent) => {
    if (e.key === 'Escape' && drag) return cancel();
    const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as const)[e.key as 'ArrowLeft'];
    if (!way) return;
    e.preventDefault();
    const p = places.find((x) => x.id === id)!;
    onChange(e.shiftKey ? resize(places, kind, id, p.w + way[0], p.h + way[1]) : nudge(places, kind, id, way[0], way[1]));
  };

  const box = (p: Place) => ({ left: `${(p.x / COLS) * 100}%`, top: `${(p.y / ROWS) * 100}%`, width: `${(p.w / COLS) * 100}%`, height: `${(p.h / ROWS) * 100}%` });
  const target = drag?.how === 'move' && preview?.find((p) => p.id === drag.id);

  return (
    <div className="relative h-full w-full">
      {back && <div className="absolute inset-0">{back}</div>}
      {/* The grid lets clicks through to what is behind; the panels take theirs back. */}
      <div ref={grid} className={`pointer-events-none absolute ${kind === 'floating' ? 'inset-2' : '-inset-1.5'}`}>
        {target && <div aria-hidden className="absolute p-1.5 transition-all duration-150" style={box(target)}><div className="h-full rounded-panel border-2 border-dashed border-brand bg-brand-soft" /></div>}
        {/* Always in the same order: a panel that moved in the page would lose the pointer. Which is on top is zIndex. */}
        {shown.map((p, i) => ({ p, i })).sort((a, b) => a.p.id.localeCompare(b.p.id)).map(({ p, i }) => {
          const panel = panels.find((x) => x.id === p.id);
          if (!panel) return null;
          const held = drag?.id === p.id;
          const change = (next: Place[]) => () => onChange(next);
          return (
            <div
              key={p.id}
              data-panel={p.id}
              className={`absolute p-1.5 focus-within:!z-30 ${held ? '!z-40' : 'transition-[left,top,width,height] duration-200'}`}
              style={{ ...box(p), zIndex: i + 1, ...(held && drag.how === 'move' && { transform: `translate(${drag.dx}px, ${drag.dy}px)`, opacity: 0.9 }) }}
            >
              <section aria-label={panel.title} className={`panel group pointer-events-auto relative flex h-full flex-col ${kind === 'floating' ? 'floats' : ''} ${held ? 'shadow-2xl' : ''}`}>
                <header {...hold(p.id, 'move')} className={`flex shrink-0 touch-none select-none items-center gap-2 py-1.5 pl-3.5 pr-1.5 ${held ? 'cursor-grabbing' : 'cursor-grab'}`}>
                  <button type="button" onKeyDown={keys(p.id)} aria-label={`Move ${panel.title}. Arrow keys move it, Shift and arrow keys resize it.`} className="flex min-w-0 flex-1 cursor-[inherit] items-center gap-2 rounded-ctl py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand">
                    <span className="text-muted [&>svg]:h-4 [&>svg]:w-4">{panel.icon}</span>
                    <span className="truncate text-[13px] font-semibold tracking-tight text-fg">{panel.title}</span>
                    {panel.badge}
                  </button>
                  <span data-no-drag>
                    <Menu trigger={() => <button type="button" aria-label={`${panel.title}: move, resize or hide`} className="rounded-ctl p-1.5 text-muted outline-none hover:bg-surface-2 hover:text-fg focus-visible:ring-2 focus-visible:ring-brand"><EllipsisVertical className="h-4 w-4" /></button>}>
                      <MenuItem icon={<ArrowLeft />} onClick={change(nudge(places, kind, p.id, -1, 0))}>Move left</MenuItem>
                      <MenuItem icon={<ArrowRight />} onClick={change(nudge(places, kind, p.id, 1, 0))}>Move right</MenuItem>
                      <MenuItem icon={<ArrowUp />} onClick={change(nudge(places, kind, p.id, 0, -1))}>Move up</MenuItem>
                      <MenuItem icon={<ArrowDown />} onClick={change(nudge(places, kind, p.id, 0, 1))}>Move down</MenuItem>
                      <div className="my-1 h-px bg-line" />
                      <MenuItem icon={<Maximize2 />} onClick={change(resize(places, kind, p.id, p.w + 2, p.h + 2))}>Bigger</MenuItem>
                      <MenuItem icon={<Minimize2 />} onClick={change(resize(places, kind, p.id, p.w - 2, p.h - 2))}>Smaller</MenuItem>
                      <MenuItem icon={<EyeOff />} onClick={change(remove(places, kind, p.id))}>Hide</MenuItem>
                    </Menu>
                  </span>
                </header>
                <div className="min-h-0 flex-1 overflow-hidden rounded-b-[inherit]">{panel.body}</div>
                <span {...hold(p.id, 'size')} aria-hidden title="Drag to resize" className="absolute bottom-0 right-0 z-10 h-5 w-5 cursor-nwse-resize touch-none after:absolute after:bottom-1.5 after:right-1.5 after:h-2 after:w-2 after:border-b-2 after:border-r-2 after:border-muted/60 hover:after:border-brand" />
              </section>
            </div>
          );
        })}
      </div>
    </div>
  );
}
