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
  if (game.lake || game.well) return RIM_COLD;
  if (game.dojo || game.train || game.gate) return RIM_WARM;
  return COLD.has(W.D.dungeons[game.dungeon]?.boss ?? '') ? RIM_COLD : RIM_WARM;
}

/** A sprite's picture: big enough for the longest sword all round the hero. */
const PW = 136, PH = 124, OX = 68, OY = 86;
interface Kept { of: object | null; frame: number; shades: unknown; pix: Pix; img: ImageData; c: HTMLCanvasElement; flat: HTMLCanvasElement | null; flatCol: string | null; used: number }
const kept: Kept[] = [];
/** As many as can be on screen drawn by this at once in one frame (the oldest is painted over). */
const KEEP = 8;
let clock = 0;
function canvas(): HTMLCanvasElement { const c = document.createElement('canvas'); c.width = PW; c.height = PH; return c; }
function slot(of: object): { k: Kept; fresh: boolean } {
  const shades = shadesNow(), hit = kept.find((k) => k.of === of && k.frame === frame.n && k.shades === shades);
  if (hit) { hit.used = ++clock; return { k: hit, fresh: false }; }
  let k = kept.length < KEEP ? null : kept.reduce((a, b) => (b.used < a.used ? b : a));
  if (!k) { const c = canvas(), img = c.getContext('2d')!.createImageData(PW, PH); k = { of, frame: 0, shades, pix: new Pix(PW, PH, OX, OY, new Uint32Array(img.data.buffer)), img, c, flat: null, flatCol: null, used: 0 }; kept.push(k); }
  k.of = of; k.frame = frame.n; k.shades = shades; k.flatCol = null; k.used = ++clock;
  return { k, fresh: true };
}
/**
 * Draws a figure with its feet at the origin of `g`: `paint` (px, g.rotate … as usual) runs once a drawn frame for each `of`.
 * Under a tint (status outline, hit flash) the whole silhouette, ink line included, comes out in that one colour.
 */
export function figure(of: object, paint: (p: Pix) => void, ink = INK_LINE): void {
  const { k, fresh } = slot(of), tint = tintColor();
  if (fresh) {
    k.pix.clear(); setTint(null);
    drawTo(k.pix as unknown as CanvasRenderingContext2D, () => paint(k.pix));
    k.pix.finish(shadeOf(ink), k.shades ? null : rimNow()); k.c.getContext('2d')!.putImageData(k.img, 0, 0); setTint(tint);
  }
  let src = k.c;
  if (tint) {
    k.flat ??= canvas(); src = k.flat;
    if (k.flatCol !== tint) { const f = k.flat.getContext('2d')!, im = f.createImageData(PW, PH), out = new Uint32Array(im.data.buffer), v = pixel(tint); k.pix.data.forEach((p, i) => { if (p) out[i] = v; }); f.putImageData(im, 0, 0); k.flatCol = tint; }
  }
  const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false; g.drawImage(src, -OX, -OY); g.imageSmoothingEnabled = sm;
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
/** The picture painted last for `of` (tests look at its pixels). */
export const pictureOf = (of: object): Pix | null => kept.find((k) => k.of === of)?.pix ?? null;
