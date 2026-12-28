// The four things every redrawn figure is made with (BACKLOG 176, docs/ART.md M6 统一重画; the bosses and small monsters after
// it use the same): `figure` paints a sprite through render/pix.ts and gives it its ink line and rim light; `tone` and
// `limb` lay a colour in three shades with a dithered fold; `follow` is the speed cloth and hair feel, half a beat late.
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { drawTo, frame, g, px, setTint, shadeOf, shadesNow, tintColor } from './gfx';
import { Pix, pixel } from './pix';

/** [light, middle, dark]. */
export type Ramp = readonly [string, string, string];

/** The ink line (docs/ART.md): deep night blue; wine black for the warm-coloured. */
export const INK_LINE = '#10142a', WARM_LINE = '#2a0f18';
/** Rim light: dimmed lamp orange where there are lamps and fires, a cold grey blue at night and in 天洞. */
export const RIM_WARM = '#9a5a30', RIM_COLD = '#5a6684';
/** Dungeons (by boss) under the open sky, or with no fire lit. */
const COLD = new Set(['hawk', 'harold', 'selene', 'augustine', 'shadow']);
export function rimNow(): string {
  if (game.mode === 'title' && game.backdrop === 'town') return RIM_WARM; // 落星镇's lamps, whatever dungeon was last on
  if (game.lake || game.well) return RIM_COLD;
  if (game.dojo || game.train || game.yard || game.gate) return RIM_WARM;
  return COLD.has(W.D.dungeons[game.dungeon]?.boss ?? '') ? RIM_COLD : RIM_WARM;
}

/** A sprite's picture `w` × `h`, the feet at (ox, oy) in it. */
export interface Frame { w: number; h: number; ox: number; oy: number }
/** Big enough for the longest sword all round the hero; and for a first-chapter boss, 老霍克's halberd turned full circle (BACKLOG 177). */
export const HERO_FRAME: Frame = { w: 136, h: 124, ox: 68, oy: 86 };
export const BOSS_FRAME: Frame = { w: 272, h: 216, ox: 136, oy: 146 };
interface Kept { size: Frame; of: object | null; frame: number; shades: unknown; pix: Pix; img: ImageData; c: HTMLCanvasElement; flat: HTMLCanvasElement; flatCol: string | null; used: number; /** Where it was drawn last (the canvas transform then). */ at: DOMMatrix | null; /** Drawn as part of whom. */ owner: object | null }
const kept: Kept[] = [];
/** Pictures kept of each size (the oldest is painted over): ten small monsters at once, two of them with afterimages. */
const KEEP = 14;
let clock = 0;
function canvas({ w, h }: Frame): HTMLCanvasElement { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function blank(size: Frame): Kept {
  const c = canvas(size), img = c.getContext('2d')!.createImageData(size.w, size.h);
  return { size, of: null, frame: 0, shades: null, pix: new Pix(size.w, size.h, size.ox, size.oy, new Uint32Array(img.data.buffer)), img, c, flat: canvas(size), flatCol: null, used: 0, at: null, owner: null };
}
/** The pictures of a size, made if there are none yet: a class whose figures first come up in a fight asks for them as it loads (BACKLOG 272). */
export function ready(size: Frame): void { if (!kept.some((q) => q.size === size)) for (let i = 0; i < KEEP; i++) kept.push(blank(size)); }
function slot(of: object, size: Frame): { k: Kept; fresh: boolean } {
  const shades = shadesNow(), hit = kept.find((k) => k.of === of && k.frame === frame.n && k.shades === shades);
  if (hit) { hit.used = ++clock; return { k: hit, fresh: false }; }
  // all of a size are made the first time one is wanted, none in the middle of a fight (BACKLOG 188)
  ready(size);
  const k = kept.reduce<Kept | null>((a, b) => (b.size === size && (!a || b.used < a.used) ? b : a), null)!;
  k.of = of; k.frame = frame.n; k.shades = shades; k.flatCol = null; k.owner = null; k.at = null; k.used = ++clock;
  return { k, fresh: true };
}
/**
 * Draws a figure with its feet at the origin of `g`: `paint` (px, g.rotate … as usual) runs once a drawn frame for each `of`.
 * Under a tint (status outline, hit flash) the whole silhouette, ink line included, comes out in that one colour.
 */
export function figure(of: object, paint: (p: Pix) => void, ink = INK_LINE, size = HERO_FRAME, rim?: string): void {
  const { k, fresh } = slot(of, size), tint = tintColor();
  if (fresh) {
    k.pix.clear(); setTint(null);
    drawTo(k.pix as unknown as CanvasRenderingContext2D, () => paint(k.pix));
    k.pix.finish(shadeOf(ink), k.shades ? null : rim ?? rimNow()); const [x, y, w, h] = k.pix.box(); if (w > 0) k.c.getContext('2d')!.putImageData(k.img, 0, 0, x, y, w, h); setTint(tint); // only the painted part: nothing else of it is ever drawn
  }
  const [bx, by, bw, bh] = k.pix.box(); let src = k.c; if (bw <= 0) return; if (drawing.now) { k.at = g.getTransform?.() ?? null; k.owner = drawing.now; } // (drawn once more out of their turn, render/behind.ts: where it stood stays, BACKLOG 249b)
  if (tint) {
    src = k.flat;
    if (k.flatCol !== tint) { const f = k.flat.getContext('2d')!, im = f.createImageData(bw, bh), out = new Uint32Array(im.data.buffer), v = pixel(tint), all = k.pix.data; for (let y = 0; y < bh; y++) for (let x = 0, i = (by + y) * size.w + bx; x < bw; x++, i++) if (all[i]) out[y * bw + x] = v; f.putImageData(im, bx, by); k.flatCol = tint; }
  }
  const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.drawImage(src, bx, by, bw, bh, bx - size.ox, by - size.oy, bw, bh); g.imageSmoothingEnabled = sm;
}

/** Whose turn it is to be drawn (render/scene.ts): every picture drawn meanwhile is theirs, 赛勒斯's hourglass and 维克多's new body too. */
export const drawing: { now: object | null } = { now: null };
/** Lays the pictures drawn in this frame as part of `of` on `c`, whose corner is at (left, top) of the world buffer, just where it went (render/behind.ts, BACKLOG 185); false if there is none. */
export function stampPicture(of: object, c: CanvasRenderingContext2D, left: number, top: number): boolean {
  let any = false;
  for (const k of kept) { if (k.owner !== of || k.frame !== frame.n || !k.at) continue; const [x, y, w, h] = k.pix.box(); if (w <= 0) continue; const m = k.at; c.setTransform(m.a, m.b, m.c, m.d, m.e - left, m.f - top); c.drawImage(k.c, x, y, w, h, x - k.size.ox, y - k.size.oy, w, h); any = true; }
  c.setTransform(1, 0, 0, 1, 0, 0); return any;
}

/** A block in three shades, light from the upper left: a light left edge and top, dark at the right and foot, a dithered fold between middle and dark. */
export function tone(x: number, y: number, w: number, h: number, [lt, mid, dk]: Ramp): void {
  x = Math.round(x); y = Math.round(y); const d = Math.max(1, Math.round(w * 0.3));
  px(x, y, w, h, mid); px(x + w - d, y, d, h, dk); px(x, y, 1, h - 1, lt); px(x, y, w - d, 1, lt);
  if (w >= 5) for (let j = 1; j < h; j++) if ((x + j) & 1) px(x + w - d - 1, y + j, 1, 1, dk);
}
/** A limb or a strip of cloth from one point to another, `w0` px wide narrowing to `w1`, in three shades. */
export function limb(x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, [lt, mid, dk]: Ramp): void {
  const dx = x1 - x0, dy = y1 - y0, flat = Math.abs(dx) > Math.abs(dy), n = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy))));
  for (let i = 0; i <= n; i++) {
    const k = i / n, w = Math.max(1, Math.round(w0 + (w1 - w0) * k)), x = Math.round(x0 + dx * k), y = Math.round(y0 + dy * k), o = Math.floor(w / 2);
    if (flat) { px(x, y - o, 1, w, mid); if (w > 1) px(x, y - o, 1, 1, lt); if (w > 2) px(x, y - o + w - 1, 1, 1, dk); }
    else { px(x - o, y, w, 1, mid); if (w > 2) px(x - o, y, 1, 1, lt); if (w > 1) px(x - o + w - 1, y, 1, 1, dk); }
  }
}
/** A small picture, one letter a pixel ('.' none), its colours in `pal`. */
export function bitmap(x: number, y: number, rows: readonly string[], pal: Record<string, string>): void {
  x = Math.round(x); y = Math.round(y);
  rows.forEach((r, j) => { for (let i = 0; i < r.length;) { const c = r[i]; let n = 1; while (r[i + n] === c) n++; if (pal[c]) px(x + i, y + j, n, 1, pal[c]); i += n; } });
}

interface Lag { t: number; x: number; y: number }
const lags = new WeakMap<object, Lag>();
/** How fast hanging cloth catches up with the body (per s): half a beat behind. */
const CATCH = 7;
/** The speed `of`'s scarf, hair and hem feel: its own (`vx` forward, `vz` up, px/s), caught up with late. */
export function follow(of: object, vx: number, vz: number): { x: number; y: number } {
  vx ||= 0; vz ||= 0; // a class card's hero is only a sketch of one
  const t = game.atime, l = lags.get(of), dt = l ? t - l.t : -1;
  if (!l || dt < 0 || dt > 0.5) { const n = { t, x: vx, y: vz }; lags.set(of, n); return n; }
  const k = 1 - Math.exp(-dt * CATCH); l.t = t; l.x += (clamp(vx, -400, 400) - l.x) * k; l.y += (clamp(vz, -400, 400) - l.y) * k; return l;
}
/** The picture painted last for `of` (light laid on it keeps to its pixels; tests look at them). */
export const pictureOf = (of: object): Pix | null => kept.filter((k) => k.of === of).reduce<Kept | null>((a, b) => (a && a.used > b.used ? a : b), null)?.pix ?? null;
