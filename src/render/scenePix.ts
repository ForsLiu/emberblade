// What the redrawn scenes are painted with (BACKLOG 180, docs/ART.md 场景, M6 统一重画): a layer is painted once, pixel by
// pixel through render/pix.ts (nothing smoothed), and kept on a canvas; colours run into each other by dithering. The night
// sky with its hole dripping ink, twisted trees, fires and hanging cages are the same few strokes in every place.
import { game } from '../logic/state';
import { makeLcg } from '../logic/rng';
import { limb, type Ramp } from './figure';
import { drawTo, g, px, ell } from './gfx';
import { Pix, pixel } from './pix';

/** docs/ART.md palette: 夜墨, 夜空蓝, 深靛, and the cold rim of a sky hole (冷青, dimmed: nothing behind the fight is as bright as the fight). */
export const INK = '#0b0d18', NIGHT = '#141a2e', INDIGO = '#232a4a', HOLE_RIM = '#3f8fa0';
/** Star dust in a rock or at the bottom of a pit: the only star gold a scene may have (docs/ART.md 颜色的规矩). */
export const DUST = '#ffd36b', DUST_D = '#a8803c'; // stardust

/** Paints `paint` into a picture `w` × `h` (0, 0 its top left). */
export function paintPix(w: number, h: number, paint: () => void): Pix {
  const p = new Pix(w + 2, h + 2, 1, 1); // a Pix keeps its outermost pixel free
  drawTo(p as unknown as CanvasRenderingContext2D, paint);
  return p;
}
/** That picture on a canvas of its own. */
export function toCanvas(p: Pix): HTMLCanvasElement {
  const w = p.w - 2, h = p.h - 2, c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d')!, im = x.createImageData(w, h), out = new Uint32Array(im.data.buffer);
  for (let y = 0; y < h; y++) out.set(p.data.subarray((y + 1) * p.w + 1, (y + 1) * p.w + 1 + w), y * w);
  x.putImageData(im, 0, 0);
  return c;
}
/** Everything painted in `p` as one flat colour, its upper edges in another (another place's middle ground bleeding into 百星井). */
export function flatten(p: Pix, body: string, edge: string): void {
  const b = pixel(body), e = pixel(edge), was = p.data.slice();
  for (let i = p.w; i < was.length; i++) if (was[i]) p.data[i] = was[i - p.w] ? b : e;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Whether the dither pattern is on at x, y for a share `k` of the pixels. */
const on = (x: number, y: number, k: number): boolean => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 < k;
/** A share `k` of the block's pixels in colour `c`. */
export function dither(x: number, y: number, w: number, h: number, c: string, k: number): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (on(i, j, k)) px(i, j, 1, 1, c);
}
/** The block filled from the top colour to the bottom one, each step dithered into the next. */
export function fade(x: number, y: number, w: number, h: number, cols: readonly string[]): void {
  const n = cols.length - 1;
  for (let j = 0; j < h; j++) {
    const t = Math.min(n - 0.001, j / Math.max(1, h - 1) * n), i = Math.floor(t), k = t - i;
    px(x, y + j, w, 1, cols[i]);
    if (k > 0.03) for (let q = x; q < x + w; q++) if (on(q, y + j, k)) px(q, y + j, 1, 1, cols[i + 1]);
  }
}
export function poly(pts: readonly (readonly [number, number])[], c: string): void {
  g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
}
/** A hill line across `w`: `at(x)` its height, filled down to `to`; its lip in `lip`. */
export function ridge(w: number, to: number, at: (x: number) => number, c: string, lip?: string): void {
  for (let x = 0; x < w; x++) { const y = Math.round(at(x)); if (y < to) { px(x, y, 1, to - y, c); if (lip) px(x, y, 1, 1, lip); } }
}

/** The night sky: stars, and one of the holes in it, an ink-black tear dripping down with a cold rim. No moon. */
export function nightSky(w: number, h: number, seed: number, cols: readonly string[], hx: number, hy: number, hr: number): void {
  const r = makeLcg(seed);
  fade(0, 0, w, h, cols);
  for (let i = 0; i < w / 5; i++) { const b = r(); px(Math.floor(r() * w), Math.floor(r() * h * 0.6), 1, 1, b < 0.18 ? '#c9d2ee' : b < 0.5 ? '#7a83ac' : '#454d74'); }
  // the hole: a ragged oval, wider than tall, the rim thin and uneven; ink running down out of it
  for (let k = -hr; k <= hr; k++) {
    const e = Math.sqrt(1 - (k / (hr + 0.5)) ** 2), wob = (n: number): number => Math.sin(k * 0.55 + n) * 1.4 + Math.sin(k * 1.7 + n * 3) * 0.8;
    const up = Math.round(hy - e * hr * 0.42 + wob(seed)), dn = Math.round(hy + e * hr * 0.42 + wob(seed + 2));
    if (dn <= up) continue;
    px(hx + k, up - 2, 1, 1, '#22405a'); px(hx + k, up - 1, 1, 1, HOLE_RIM); px(hx + k, up, 1, dn - up, '#05060c'); px(hx + k, dn, 1, 1, '#2c6274');
  }
  for (let i = 0; i < 6; i++) {
    const x = Math.round(hx - hr * 0.7 + i * hr * 0.28), len = 14 + Math.floor(r() * 34);
    for (let j = 0; j < len; j++) px(x, hy + Math.round(hr * 0.2) + j, j < len * 0.5 ? 2 : 1, 1, '#05060c');
    px(x - 1, hy + Math.round(hr * 0.42) + 2, 1, Math.round(len * 0.4), '#22405a'); px(x - 1, hy + Math.round(hr * 0.2) + len - 2, 3, 3, '#05060c');
  }
}

/** A dead tree: a trunk leaning to `lean`, forking into thinner limbs. `droop` > 0 bends the twigs down, < 0 up like claws. */
export function deadTree(x: number, y: number, h: number, w: number, lean: number, droop: number, r: () => number, c: Ramp): void {
  const grow = (x0: number, y0: number, a: number, len: number, wd: number, depth: number): void => {
    const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len; limb(x0, y0, x1, y1, wd, Math.max(1, wd * 0.6), c);
    if (depth <= 0 || len < 5) return;
    const n = depth > 2 ? 2 : 2 + Math.floor(r() * 2);
    for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, b = a + s * (0.35 + r() * 0.6); grow(x1, y1, b + Math.cos(b) * droop * 0.45, len * (0.55 + r() * 0.25), Math.max(1, wd * 0.6), depth - 1); }
    if (depth > 1 && r() < 0.7) { const s = r() < 0.5 ? 1 : -1, k = 0.35 + r() * 0.4; grow(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, a + s * (0.9 + r() * 0.4), len * 0.5, Math.max(1, wd * 0.4), depth - 2); }
  };
  grow(x, y, -Math.PI / 2 + lean, h * 0.42, w, 3);
  // roots gripping the ground
  for (const s of [-1, 1]) limb(x + s * w * 0.3, y - 5, x + s * (w * 0.9 + 3), y, Math.max(2, w * 0.5), 1, c);
}

/** Chain links from y0 down to y1. */
export function chain(x: number, y0: number, y1: number, c: string, d: string): void { for (let y = y0; y < y1; y += 4) { px(x, y, 1, 3, c); px(x - 1, y + 1, 3, 1, d); } }

/** A toothed wheel seen from the front: rim, spokes and hub, teeth turned by `turn` (0–1 of a tooth). */
export function gear(x: number, y: number, r: number, teeth: number, turn: number, [lt, mid, dk]: Ramp, spokes = 6): void {
  for (let i = 0; i < teeth; i++) { const a = (i + turn) / teeth * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), t = Math.max(1.5, r * Math.PI / teeth * 0.5); poly([[x + c * (r - 2) - s * t, y + s * (r - 2) + c * t], [x + c * (r + 4) - s * t * 0.7, y + s * (r + 4) + c * t * 0.7], [x + c * (r + 4) + s * t * 0.7, y + s * (r + 4) - c * t * 0.7], [x + c * (r - 2) + s * t, y + s * (r - 2) - c * t]], c + s < -0.3 ? lt : mid); }
  // the rim as rows, so the middle stays open
  const r2 = Math.max(2, r * 0.72);
  for (let j = -r; j <= r; j++) {
    const a = Math.round(Math.sqrt(Math.max(0, r * r - j * j))), b = Math.abs(j) < r2 ? Math.round(Math.sqrt(r2 * r2 - j * j)) : 0;
    if (b) { px(x - a, y + j, a - b, 1, mid); px(x + b, y + j, a - b, 1, dk); } else px(x - a, y + j, a * 2, 1, j < 0 ? mid : dk);
    px(x - a, y + j, 1, 1, j < r * 0.5 ? lt : mid);
  }
  for (let i = 0; i < spokes; i++) { const a = (i / spokes + turn / teeth) * Math.PI * 2; limb(x, y, x + Math.cos(a) * r2, y + Math.sin(a) * r2, Math.max(2, r * 0.14), Math.max(2, r * 0.12), [lt, mid, dk]); }
  ell(x, y, r * 0.24, r * 0.24, dk); ell(x - 0.5, y - 0.5, r * 0.18, r * 0.18, mid); px(x - 1, y - 1, 2, 2, lt);
}

/** Soft light, one picture a colour and size, laid on by adding. */
const glows = new Map<string, HTMLCanvasElement>();
export function glow(x: number, y: number, r: number, rgb: string, a: number): void {
  const key = rgb + r; let c = glows.get(key);
  if (!c) { c = document.createElement('canvas'); c.width = c.height = r * 2; const q = c.getContext('2d')!, gr = q.createRadialGradient(r, r, 1, r, r, r); gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.4, `rgba(${rgb},.38)`); gr.addColorStop(1, `rgba(${rgb},0)`); q.fillStyle = gr; q.fillRect(0, 0, r * 2, r * 2); glows.set(key, c); }
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(c, Math.round(x - r), Math.round(y - r)); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
/** How a flame stands now, 0 to 1 (still while the game is frozen: `atime` stops). */
export const flicker = (n: number): number => 0.5 + 0.3 * Math.sin(game.atime * 11 + n * 2.3) + 0.2 * Math.sin(game.atime * 17 + n);
/** A flame standing on x, y. */
export function flame(x: number, y: number, s: number, n: number): void {
  const f = flicker(n), h = Math.round(s * (2.4 + f * 1.2)), w = Math.max(1, Math.round(s));
  px(x - w, y - h * 0.6, w * 2, Math.ceil(h * 0.6), '#e8682a'); px(x - Math.ceil(w / 2), y - h, w, Math.ceil(h * 0.7), '#ff8a2a'); px(x - Math.ceil(w / 2), y - Math.ceil(h * 0.45), Math.max(1, w), Math.ceil(h * 0.4), '#ffc07a');
}
