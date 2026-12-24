/**
 * Where panels sit on a Board: a grid of COLS by ROWS that stretches to the screen, so one layout fits a laptop and a TV.
 *   tiled      panels never overlap: dropping one on another swaps them, and a neighbour gives way when one is resized
 *   floating   panels lie over what is behind them (a map) and may overlap; the last one is on top
 */
export interface Place { id: string; x: number; y: number; w: number; h: number }
export type BoardKind = 'tiled' | 'floating';

export const COLS = 24;
export const ROWS = 16;
export const MIN_W = 4;
export const MIN_H = 3;

const clamp = (v: number, low: number, high: number) => Math.min(Math.max(v, low), Math.max(low, high));
/** Whole cells, inside the grid, not too small. */
export const tidy = (p: Place): Place => {
  const w = clamp(Math.round(p.w), MIN_W, COLS);
  const h = clamp(Math.round(p.h), MIN_H, ROWS);
  return { id: p.id, w, h, x: clamp(Math.round(p.x), 0, COLS - w), y: clamp(Math.round(p.y), 0, ROWS - h) };
};
const overlap = (a: Place, b: Place) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const clash = (all: Place[]) => all.some((a, i) => all.slice(i + 1).some((b) => overlap(a, b)));
const replace = (all: Place[], ...changed: Place[]) => all.map((p) => changed.find((c) => c.id === p.id) ?? p);
export const toFront = (all: Place[], id: string) => [...all.filter((p) => p.id !== id), ...all.filter((p) => p.id === id)];

/** The panel dropped with its corner at x, y. `over` is the cell under the pointer (tiled: which panel to swap with). */
export function move(all: Place[], kind: BoardKind, id: string, x: number, y: number, over?: { x: number; y: number }): Place[] {
  const me = all.find((p) => p.id === id);
  if (!me) return all;
  const next = tidy({ ...me, x, y });
  if (kind === 'floating') return replace(all, next);
  const at = over ?? { x: next.x + next.w / 2, y: next.y + next.h / 2 };
  const other = all.find((p) => p.id !== id && at.x >= p.x && at.x < p.x + p.w && at.y >= p.y && at.y < p.y + p.h);
  if (other) return replace(all, { ...other, id }, { ...me, id: other.id });
  const placed = replace(all, next);
  return clash(placed) ? all : placed;
}

/** Tiled: the panel in the next place in that direction, to swap with. Floating: two cells that way. */
export function nudge(all: Place[], kind: BoardKind, id: string, dx: -1 | 0 | 1, dy: -1 | 0 | 1): Place[] {
  const me = all.find((p) => p.id === id);
  if (!me) return all;
  if (kind === 'floating') return move(all, kind, id, me.x + dx * 2, me.y + dy * 2);
  const beyond = (p: Place) => (dx > 0 ? p.x >= me.x + me.w : dx < 0 ? p.x + p.w <= me.x : dy > 0 ? p.y >= me.y + me.h : p.y + p.h <= me.y);
  const gap = (p: Place) => Math.abs(p.x + p.w / 2 - me.x - me.w / 2) + Math.abs(p.y + p.h / 2 - me.y - me.h / 2);
  const other = all.filter((p) => p.id !== id && beyond(p)).sort((a, b) => gap(a) - gap(b))[0];
  if (other) return replace(all, { ...other, id }, { ...me, id: other.id });
  return move(all, kind, id, me.x + dx * 2, me.y + dy * 2);
}

/** A new width and height. Tiled: the panels along that edge grow or shrink with it, or nothing changes if they can't. */
export function resize(all: Place[], kind: BoardKind, id: string, w: number, h: number): Place[] {
  const me = all.find((p) => p.id === id);
  if (!me) return all;
  const next = { ...me, w: clamp(Math.round(w), MIN_W, COLS - me.x), h: clamp(Math.round(h), MIN_H, ROWS - me.y) };
  if (kind === 'floating') return replace(all, next);
  const side = (before: Place[], from: 'x' | 'y', size: 'w' | 'h'): Place[] => {
    const now = before.find((p) => p.id === id)!;
    const old = now[from] + now[size];
    const edge = now[from] + next[size];
    if (old === edge) return before;
    // Everything along that edge moves with it: panels ending there, panels starting there, and theirs in turn.
    const [across, span] = from === 'x' ? (['y', 'h'] as const) : (['x', 'w'] as const);
    const ends = new Set([id]);
    const starts = new Set<string>();
    const meets = (p: Place, others: Set<string>) => before.some((o) => others.has(o.id) && p[across] < o[across] + o[span] && o[across] < p[across] + p[span]);
    for (let counted = 0; counted !== ends.size + starts.size; ) {
      counted = ends.size + starts.size;
      for (const p of before) {
        if (p[from] === old && meets(p, ends)) starts.add(p.id);
        if (p[from] + p[size] === old && meets(p, starts)) ends.add(p.id);
      }
    }
    const after = before.map((p) => (ends.has(p.id) ? { ...p, [size]: p[size] + edge - old } : starts.has(p.id) ? { ...p, [from]: edge, [size]: p[size] + old - edge } : p));
    return clash(after) || after.some((p) => p.w < MIN_W || p.h < MIN_H) ? before : after;
  };
  return side(side(all, 'x', 'w'), 'y', 'h');
}

/** How much of each side floating panels cover, so what lies behind can be centred in the open part. */
export function covers(all: Place[]) {
  const c = { left: 0, right: 0, top: 0, bottom: 0 };
  for (const p of all) {
    if (p.h >= ROWS / 3 && p.w <= COLS / 2 && p.x === 0) c.left = Math.max(c.left, p.w / COLS);
    else if (p.h >= ROWS / 3 && p.w <= COLS / 2 && p.x + p.w === COLS) c.right = Math.max(c.right, p.w / COLS);
    else if (p.h <= ROWS / 3 && p.y === 0) c.top = Math.max(c.top, p.h / ROWS);
    else if (p.h <= ROWS / 3 && p.y + p.h === ROWS) c.bottom = Math.max(c.bottom, p.h / ROWS);
  }
  return c;
}

/** Hides a panel. Tiled: the panels along one of its sides take its room, when they fit it exactly. */
export function remove(all: Place[], kind: BoardKind, id: string): Place[] {
  const gone = all.find((p) => p.id === id);
  const rest = all.filter((p) => p.id !== id);
  if (!gone || kind === 'floating') return rest;
  const sides: [touching: (p: Place) => boolean, grown: (p: Place) => Place, inside: 'x' | 'y'][] = [
    [(p) => p.y + p.h === gone.y, (p) => ({ ...p, h: p.h + gone.h }), 'x'],
    [(p) => p.y === gone.y + gone.h, (p) => ({ ...p, y: gone.y, h: p.h + gone.h }), 'x'],
    [(p) => p.x + p.w === gone.x, (p) => ({ ...p, w: p.w + gone.w }), 'y'],
    [(p) => p.x === gone.x + gone.w, (p) => ({ ...p, x: gone.x, w: p.w + gone.w }), 'y'],
  ];
  for (const [touching, grown, along] of sides) {
    const size = along === 'x' ? 'w' : 'h';
    const near = rest.filter((p) => touching(p) && p[along] >= gone[along] && p[along] + p[size] <= gone[along] + gone[size]);
    if (near.length && near.reduce((sum, p) => sum + p[size], 0) === gone[size]) return replace(rest, ...near.map(grown));
  }
  return rest;
}

/** Shows a panel. Floating: at its usual place. Tiled: in an empty spot, or in half of the biggest panel. */
export function add(all: Place[], kind: BoardKind, usual: Place): Place[] {
  if (all.some((p) => p.id === usual.id)) return toFront(all, usual.id);
  if (kind === 'floating' || !all.length) return [...all, kind === 'tiled' ? { id: usual.id, x: 0, y: 0, w: COLS, h: ROWS } : tidy(usual)];
  const free = (p: Place) => !all.some((o) => overlap(o, p));
  for (let y = 0; y <= ROWS - 5; y++) {
    for (let x = 0; x <= COLS - 6; x++) {
      const spot = { id: usual.id, x, y, w: 6, h: 5 };
      if (!free(spot)) continue;
      while (spot.x + spot.w < COLS && free({ ...spot, w: spot.w + 1 })) spot.w++;
      while (spot.y + spot.h < ROWS && free({ ...spot, h: spot.h + 1 })) spot.h++;
      return [...all, spot];
    }
  }
  const [big] = [...all].sort((a, b) => b.w * b.h - a.w * a.h);
  const wide = big.w >= big.h; // cells are wider than they are tall, so this keeps halves close to square
  const half = Math.floor((wide ? big.w : big.h) / 2);
  if (half < (wide ? MIN_W : MIN_H)) return all;
  return wide
    ? [...replace(all, { ...big, w: big.w - half }), { id: usual.id, x: big.x + big.w - half, y: big.y, w: half, h: big.h }]
    : [...replace(all, { ...big, h: big.h - half }), { id: usual.id, x: big.x, y: big.y + big.h - half, w: big.w, h: half }];
}
