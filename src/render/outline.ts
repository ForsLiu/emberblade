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
  if (!col) return;
  o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'source-over'; o.globalAlpha = 1; o.clearRect(0, 0, VW, VH);
  o.setTransform(g.getTransform());
  drawTo(o, () => {
    setTint(col);
    for (const [dx, dy] of DIRS) draw(sx + dx, sy + dy);
    o.globalCompositeOperation = 'destination-out'; draw(sx, sy); o.globalCompositeOperation = 'source-over';
    setTint(null);
  });
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(oc, 0, 0); g.restore();
}
