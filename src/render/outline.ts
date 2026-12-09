// Status outlines (docs/PILLARS.md 状态提示): a 1 px ring around the whole silhouette, weapon included, in the colour of
// statusOf(e). Drawn before the body; only the ring outside the silhouette is kept, so a fading or see-through body
// does not show the outline colour through it.
import { ARMOR_FLIP, ARMOR_RED, ARMOR_YELLOW, INV_WHITE, VH, VW } from '../logic/consts';
import { game, dbg } from '../logic/state';
import { statusOf, type Status } from '../logic/status';
import type { Actor } from '../logic/types';
import { drawTo, g, setTint } from './gfx';

const oc = document.createElement('canvas'); oc.width = VW; oc.height = VH;
const o = oc.getContext('2d')!;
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
  if (col) ring(o, sx, sy, draw, col);
}

/** A 1 px ring of `col` around whatever `draw` paints at (sx, sy), on canvas `c` (cleared first), then copied into the world buffer at `alpha`. */
function ring(c: CanvasRenderingContext2D, sx: number, sy: number, draw: (x: number, y: number) => void, col: string, alpha = 1): void {
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, VW, VH);
  c.setTransform(g.getTransform());
  drawTo(c, () => {
    setTint(col);
    for (const [dx, dy] of DIRS) draw(sx + dx, sy + dy);
    c.globalCompositeOperation = 'destination-out'; draw(sx, sy); c.globalCompositeOperation = 'source-over';
    setTint(null);
  });
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alpha; g.drawImage(c.canvas, 0, 0); g.restore();
}

const rc = document.createElement('canvas'); rc.width = VW; rc.height = VH;
const r = rc.getContext('2d')!;
/** The cold cyan rim light of a star shade (docs/ART.md 星影), on its own canvas so it can be drawn inside a status outline pass. */
export function drawRim(sx: number, sy: number, draw: (x: number, y: number) => void, col: string, alpha: number): void {
  ring(r, sx, sy, draw, col, alpha);
}
