// Status outlines (docs/PILLARS.md 状态提示): a 1 px ring around the whole silhouette, weapon included, in the colour of
// statusOf(e). Drawn before the body; only the ring outside the silhouette is kept, so a fading or see-through body
// does not show the outline colour through it.
import { ARMOR_FLIP, ARMOR_RED, ARMOR_YELLOW, INV_WHITE, VH, VW } from '../logic/consts';
import { game, dbg } from '../logic/state';
import { statusOf, type Status } from '../logic/status';
import { mounted } from '../logic/mount';
import type { Actor } from '../logic/types';
import { drawTo, frameCtx, g, setTint } from './gfx';

const oc = document.createElement('canvas'); oc.width = VW; oc.height = VH;
const o = frameCtx(oc);
/** The flat silhouette a ring is made of, with room past the picture's edge for a figure half out of it: one for the outline, one for a rim (a rim can be part of the silhouette an outline goes round). */
const EDGE = 4, flat = (): CanvasRenderingContext2D => { const c = document.createElement('canvas'); c.width = VW + 2 * EDGE; c.height = VH + 2 * EDGE; return frameCtx(c); };
const of = flat(), rf = flat();
/** The two made of many pieces are painted once and laid down nine times (BACKLOG 188); the others are one small picture each (figure.ts), which is laid nine times as it is. How far these two may reach from the feet, px (the shadow's sword raised is 208 high; draw188.spec.ts looks at every move): only that part of a canvas is wiped and laid. */
interface Reach { x: number; up: number; down: number }
const SHADOW: Reach = { x: 190, up: 230, down: 84 }, HERO: Reach = { x: 72, up: 90, down: 42 }, RIDER: Reach = { x: 100, up: 96, down: 42 } /* (BACKLOG 333) */;
const reachOf = (e: Actor): Reach | null => (dbg.wholeRing ? null : e.kind === 'hero' ? (mounted() ? RIDER : HERO) : e.kind === 'boss' && e.bid === 'shadow' ? SHADOW : null);
const DIRS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

/** Outline colour for a status; super armor flips with game.atime, so it stops when frozen and slows in slow motion. */
export function statusColor(s: Status): string | null {
  if (s === 'inv') return INV_WHITE;
  if (s === 'armor') return Math.floor(game.atime / ARMOR_FLIP) % 2 === 0 ? ARMOR_RED : ARMOR_YELLOW;
  return null;
}

/** Draws `e`'s status outline (if any) into the world buffer; `draw` paints the sprite at a screen position. */
export function drawOutline(e: Actor, sx: number, sy: number, draw: (x: number, y: number) => void): void {
  const col = dbg.noOutline ? null : statusColor(statusOf(e));
  if (col) ring(o, of, reachOf(e), sx, sy, draw, col); last = col ? e : null;
}
/** Whose outline is on the canvas now. */
let last: Actor | null = null;
/** `e`'s status outline just as it went onto the world buffer, if it has one and it was drawn last (render/clearView.ts). */
export const ringOf = (e: Actor): HTMLCanvasElement | null => (last === e ? oc : null);

/** A 1 px ring of `col` around whatever `draw` paints at (sx, sy), on canvas `c` (cleared first; `f` holds the flat silhouette), then copied into the world buffer at `alpha`. */
function ring(c: CanvasRenderingContext2D, f: CanvasRenderingContext2D, R: Reach | null, sx: number, sy: number, draw: (x: number, y: number) => void, col: string, alpha = 1): void {
  const m = g.getTransform(); for (const q of [c, f]) { q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; }
  // the part of `c` it takes: all of it, or a pixel more each way than the silhouette may reach
  let l = 0, t = 0, w = VW, h = VH;
  if (R) { const X = m.a * sx + m.c * sy + m.e, Y = m.b * sx + m.d * sy + m.f; l = Math.max(-EDGE, Math.floor(X - R.x)); t = Math.max(-EDGE, Math.floor(Y - R.up)); w = Math.min(VW + EDGE, Math.ceil(X + R.x)) - l; h = Math.min(VH + EDGE, Math.ceil(Y + R.down)) - t; if (w <= 0 || h <= 0) return; }
  c.clearRect(l - 1, t - 1, w + 2, h + 2);
  let lay = (dx: number, dy: number): void => draw(sx + dx, sy + dy);
  if (R) {
    f.clearRect(l + EDGE, t + EDGE, w, h); f.save(); f.beginPath(); f.rect(l + EDGE, t + EDGE, w, h); f.clip();
    f.setTransform(m.a, m.b, m.c, m.d, m.e + EDGE, m.f + EDGE); drawTo(f, () => { setTint(col); draw(sx, sy); setTint(null); }); f.restore();
    lay = (dx, dy) => c.drawImage(f.canvas, l + EDGE, t + EDGE, w, h, l + m.a * dx + m.c * dy, t + m.b * dx + m.d * dy, w, h);
  } else c.setTransform(m);
  drawTo(c, () => {
    setTint(col);
    for (const [dx, dy] of DIRS) lay(dx, dy);
    c.globalCompositeOperation = 'destination-out'; lay(0, 0); c.globalCompositeOperation = 'source-over';
    setTint(null);
  });
  const u = Math.max(0, l - 1), v = Math.max(0, t - 1), cw = Math.min(VW, l + w + 1) - u, ch = Math.min(VH, t + h + 1) - v; if (cw <= 0 || ch <= 0) return;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alpha; g.drawImage(c.canvas, u, v, cw, ch, u, v, cw, ch); g.restore();
}

const rc = document.createElement('canvas'); rc.width = VW; rc.height = VH;
const r = frameCtx(rc);
/** The cold cyan rim light of a star shade (docs/ART.md 星影), on its own canvas so it can be drawn inside a status outline pass. */
export function drawRim(e: Actor, sx: number, sy: number, draw: (x: number, y: number) => void, col: string, alpha: number): void {
  ring(r, rf, reachOf(e), sx, sy, draw, col, alpha);
}
