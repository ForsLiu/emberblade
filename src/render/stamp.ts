// Drawn many times over, painted once (BACKLOG 188, SPEC M7 4.): a status outline draws a sprite ten times in a frame, twelve
// riders gallop in step, a circle's rings never change. `stamp` paints such a piece on a small canvas and lays that down
// each time. The canvas has the same turn, scale, share of a pixel, see-throughness, tint and shading as the place it goes to, so
// the picture is the one it would be drawn directly (layers laid on a clear canvas first come out the same).
import { drawTo, frame, frameCtx, g, shadesNow, tintColor } from './gfx';

/** A canvas's size: a piece that does not fit is drawn directly. */
const W = 320, H = 200, POOL = 24;
interface Kept { x: CanvasRenderingContext2D; key: string; shades: unknown; /** The drawn frame it is good for (0: for good). */ frame: number; used: number; w: number; h: number }
const pool: Kept[] = [];
for (let i = 0; i < POOL; i++) { const c = document.createElement('canvas'); c.width = W; c.height = H; pool.push({ x: frameCtx(c), key: '', shades: null, frame: 0, used: 0, w: W, h: H }); }
let clock = 0;

/**
 * Draws `paint` at the origin of `g`. `key` names it and everything its look depends on besides the state of `g`; `box` holds
 * all of it (x, y, w, h in the units of `g`). `good` 'frame': until the next drawn frame (it moves with the time); 'kept': as
 * long as there is room.
 */
export function stamp(key: string, good: 'frame' | 'kept', box: readonly [number, number, number, number], paint: () => void): void {
  const m = g.getTransform?.(); if (!m) { paint(); return; } // painted pixel by pixel (render/pix.ts): once a frame as it is
  const [x, y, w, h] = box, xs = [x, x + w].flatMap((u) => [y, y + h].map((v) => m.a * u + m.c * v)), ys = [x, x + w].flatMap((u) => [y, y + h].map((v) => m.b * u + m.d * v));
  const ex = Math.floor(m.e), ey = Math.floor(m.f), left = Math.floor(Math.min(...xs)) - 1, top = Math.floor(Math.min(...ys)) - 1, pw = Math.ceil(Math.max(...xs)) + 2 - left, ph = Math.ceil(Math.max(...ys)) + 2 - top;
  if (!(pw <= W && ph <= H)) { paint(); return; }
  const a = g.globalAlpha, shades = shadesNow(), full = `${key}|${m.a} ${m.b} ${m.c} ${m.d} ${m.e - ex} ${m.f - ey}|${a}|${tintColor()}|${left} ${top} ${pw} ${ph}`, f = good === 'frame' ? frame.n : 0;
  let k = pool.find((q) => q.key === full && q.shades === shades && q.frame === f);
  if (!k) {
    k = pool.reduce((p, q) => (q.used < p.used ? q : p));
    const c = k.x; k.key = ''; // whole, or not kept at all
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, k.w, k.h); c.save();
    c.setTransform(m.a, m.b, m.c, m.d, m.e - ex - left, m.f - ey - top); c.globalAlpha = a;
    drawTo(c, paint); c.restore();
    Object.assign(k, { key: full, shades, frame: f, w: pw, h: ph });
  }
  k.used = ++clock;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(k.x.canvas, 0, 0, pw, ph, ex + left, ey + top, pw, ph); g.restore();
}
