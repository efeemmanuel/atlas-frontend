/**
 * Pins that drive. The API sends the last stretch of road with a time for each corner; the bike is shown a few seconds behind
 * and drives along it, a little faster or slower so that it is still going when the next news comes. It never drives further than it was seen.
 * One clock moves all of them, so fifty bikes cost about as much as one.
 */
import type { Map, Marker } from 'maplibre-gl';

/** Epoch seconds and a place. */
export type Step = [at: number, latitude: number, longitude: number];
type At = { lat: number; lng: number };

/** Without news for this long nobody knows the way: it slides over in a moment. */
const SILENCE = 75, SLIDE = 3;
/** How long the news usually takes, in seconds: it starts from a guess and is measured. */
const EVERY = { first: 12, least: 6, most: 25 };
const TURN = 0.18, CAMERA_TURN = 0.7;

const metres = (a: At, b: At) => Math.hypot((a.lat - b.lat) * 111_195, (a.lng - b.lng) * 111_195 * Math.cos((a.lat * Math.PI) / 180));
/** Turning from 350 to 10 degrees goes 20 one way, not 340 the other. */
const turn = (from: number, to: number) => ((to - from + 540) % 360) - 180;
const facing = (a: At, b: At) => ((Math.atan2((b.lng - a.lng) * Math.cos((a.lat * Math.PI) / 180), b.lat - a.lat) * 180) / Math.PI + 360) % 360;
const place = (s: Step): At => ({ lat: s[1], lng: s[2] });

export class Mover {
  at: At;
  /** Which way it faces; null stands upright. */
  turned: number | null = null;
  private steps: Step[];
  private now: number;
  private every = EVERY.first;
  private told = performance.now();
  private goal = 0;

  constructor(readonly id: string, readonly marker: Marker, steps: Step[], heading: number | null) {
    this.steps = steps;
    this.now = Math.max(steps[0][0], steps.at(-1)![0] - this.every);
    this.at = this.where();
    this.face(heading);
    this.turned = heading === null ? null : this.goal;
    this.show();
  }

  private where(): At {
    const s = this.steps;
    while (s.length > 1 && s[1][0] <= this.now) s.shift();
    if (s.length === 1 || this.now <= s[0][0]) return place(s[0]);
    const k = (this.now - s[0][0]) / (s[1][0] - s[0][0]), [a, b] = [place(s[0]), place(s[1])];
    return { lat: a.lat + (b.lat - a.lat) * k, lng: a.lng + (b.lng - a.lng) * k };
  }

  /** It looks where it drives. Standing still it keeps looking the way it came; the phone's word counts only before it moved. */
  private face(heading: number | null) {
    const [a, b] = this.steps;
    if (b && metres(place(a), place(b)) > 3) this.goal = facing(place(a), place(b));
    else if (this.turned === null && heading !== null) this.goal = heading;
  }

  hear(steps: Step[], heading: number | null) {
    const last = this.steps.at(-1)!, news = steps.filter((s) => s[0] > last[0] + 0.05);
    if (heading === null) this.turned = null;
    else if (this.turned === null) { this.face(heading); this.turned = this.goal; }
    if (!news.length) return;
    const t = performance.now();
    this.every = Math.min(EVERY.most, Math.max(EVERY.least, this.every * 0.6 + ((t - this.told) / 1000) * 1.15 * 0.4));
    this.told = t;
    if (news[0][0] - last[0] > SILENCE) {
      this.now = news[0][0] - SLIDE;
      this.steps = [[this.now, this.at.lat, this.at.lng], ...news];
    } else this.steps.push(...news);
  }

  /** What it still has to drive to where it was last seen. */
  rest = () => this.steps.slice(1).filter((s) => s[0] > this.now).map(place);

  /** False: nothing moves any more. */
  go(seconds: number) {
    const end = this.steps.at(-1)![0], behind = end - this.now;
    // The page was away for a while: it doesn't run after everything it missed.
    if (behind > SILENCE) this.now = end - this.every;
    this.now = Math.min(end, this.now + seconds * Math.min(4, Math.max(0.25, behind / this.every)));
    this.at = this.where();
    this.face(null);
    const left = this.turned === null ? 0 : turn(this.turned, this.goal);
    if (this.turned !== null) this.turned += left * (1 - Math.exp(-seconds / TURN));
    this.show();
    return this.now < end || Math.abs(left) > 0.3;
  }

  /** For people who don't want things to move. */
  arrive() {
    this.now = this.steps.at(-1)![0];
    this.at = this.where();
    if (this.turned !== null) this.turned = this.goal;
    this.show();
  }

  private show() {
    this.marker.setLngLat(this.at);
    this.marker.setRotation(this.turned ?? 0);
  }
}

export class Drive {
  readonly movers = new globalThis.Map<string, Mover>();
  /** Pins that go along with another one, such as the words under it. */
  readonly riders = new globalThis.Map<string, { with: string; marker: Marker }>();
  /** The one the map drives along with, and from when. */
  private camera: { id: string; from: number } | null = null;
  private onMove?: () => void;
  private frame = 0;
  private last = 0;
  private said = 0;

  constructor(private readonly map: Map) {}

  start() {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.step);
  }
  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }
  /** Said about ten times a second while something moves, and at once. */
  tell(onMove?: () => void) {
    this.onMove = onMove;
    this.told();
  }
  told() {
    try { this.onMove?.(); } catch { /* the style is being changed; the next move draws it */ }
  }
  follow(id: string, from: number) { this.camera = { id, from }; }
  letGo(id: string) { if (this.camera?.id === id) this.camera = null; }
  along() {
    for (const r of this.riders.values()) { const m = this.movers.get(r.with); if (m) r.marker.setLngLat(m.at); }
  }

  private step = (t: number) => {
    const seconds = Math.min(0.25, Math.max(0, (t - this.last) / 1000));
    const away = t - this.last > 5000;
    this.last = t;
    let busy = false;
    for (const m of this.movers.values()) if (m.go(away ? 1 : seconds)) busy = true;
    this.along();
    const c = this.camera, m = c && this.movers.get(c.id);
    if (m && t > c.from) this.map.jumpTo({ center: m.at, ...(m.turned !== null && { bearing: this.map.getBearing() + turn(this.map.getBearing(), m.turned) * (1 - Math.exp(-seconds / CAMERA_TURN)) }) });
    if (t - this.said > 90 || !busy) { this.said = t; this.told(); }
    // The camera turns slower than the bike: it goes on until it looks the same way.
    if (m && m.turned !== null && (t <= c!.from || Math.abs(turn(this.map.getBearing(), m.turned)) > 0.3)) busy = true;
    this.frame = busy ? requestAnimationFrame(this.step) : 0;
  };
}

/** A line that begins or ends at a bike which is still driving there is drawn up to the bike, not ahead of it. `end`: where it was last seen. */
export function upTo(points: At[], end: At, at: At, rest: At[]): At[] {
  const same = (p?: At) => !!p && p.lat === end.lat && p.lng === end.lng;
  if (same(points[0])) return [at, ...rest, ...points.slice(1)];
  if (!same(points.at(-1))) return points;
  const kept = points.slice(0, -1), way = [at, ...rest];
  while (kept.length && way.some((p, i) => i + 1 < way.length && off(kept.at(-1)!, p, way[i + 1]) < 12)) kept.pop();
  return [...kept, at];
}

/** Metres from a place to a stretch. */
function off(p: At, a: At, b: At) {
  const k = Math.cos((p.lat * Math.PI) / 180) * 111_195, [ax, ay, bx, by] = [(a.lng - p.lng) * k, (a.lat - p.lat) * 111_195, (b.lng - p.lng) * k, (b.lat - p.lat) * 111_195];
  const [dx, dy] = [bx - ax, by - ay], long = dx * dx + dy * dy, t = long ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / long)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy);
}
