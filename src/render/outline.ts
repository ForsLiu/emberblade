// Status outlines (docs/PILLARS.md 状态提示): a 1 px ring around the whole silhouette, weapon included, in the colour of
// statusOf(e). Drawn before the body; only the ring outside the silhouette is kept, so a fading or see-through body
// does not show the outline colour through it.
import { ARMOR_FLIP, ARMOR_RED, ARMOR_YELLOW, INV_WHITE, VH, VW } from '../logic/consts';
import { game, dbg } from '../logic/state';
import { statusOf, type Status } from '../logic/status';
import type { Actor } from '../logic/types';
import { drawTo, frameCtx, g, setTint } from './gfx';

const oc = document.createElement('canvas'); oc.width = VW; oc.height = VH;
const o = frameCtx(oc);
/** The flat silhouette a ring is made of, with room past the picture's edge for a figure half out of it: one for the outline, one for a rim (a rim can be part of the silhouette an outline goes round). */
const EDGE = 4, flat = (): CanvasRenderingContext2D => { const c = document.createElement('canvas'); c.width = VW + 2 * EDGE; c.height = VH + 2 * EDGE; return frameCtx(c); };
const of = flat(), rf = flat();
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
  if (col) ring(o, of, sx, sy, draw, col);
}

/** A 1 px ring of `col` around whatever `draw` paints at (sx, sy), on canvas `c` (cleared first; `f` holds the flat silhouette), then copied into the world buffer at `alpha`. */
function ring(c: CanvasRenderingContext2D, f: CanvasRenderingContext2D, sx: number, sy: number, draw: (x: number, y: number) => void, col: string, alpha = 1): void {
  // painted once, then laid down a pixel off each way and cut out where it stands (BACKLOG 188: it was painted nine times)
  const m = g.getTransform();
  for (const q of [c, f]) { q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.clearRect(0, 0, VW + 2 * EDGE, VH + 2 * EDGE); }
  f.setTransform(m.a, m.b, m.c, m.d, m.e + EDGE, m.f + EDGE);
  drawTo(f, () => { setTint(col); draw(sx, sy); setTint(null); });
  const lay = (dx: number, dy: number): void => c.drawImage(f.canvas, m.a * dx + m.c * dy - EDGE, m.b * dx + m.d * dy - EDGE);
  for (const [dx, dy] of DIRS) lay(dx, dy);
  c.globalCompositeOperation = 'destination-out'; lay(0, 0); c.globalCompositeOperation = 'source-over';
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alpha; g.drawImage(c.canvas, 0, 0); g.restore();
}

const rc = document.createElement('canvas'); rc.width = VW; rc.height = VH;
const r = frameCtx(rc);
/** The cold cyan rim light of a star shade (docs/ART.md 星影), on its own canvas so it can be drawn inside a status outline pass. */
export function drawRim(sx: number, sy: number, draw: (x: number, y: number) => void, col: string, alpha: number): void {
  ring(r, rf, sx, sy, draw, col, alpha);
}
