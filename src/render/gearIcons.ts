// Equipment slot icons (BACKLOG 66, docs/ART.md 装备图标和材料): one 12×12 icon per slot, drawn in code, outlined in
// 深夜蓝, inside a 1-pixel border of the grade colour; a small 暗金 lock in the top-left corner for a locked piece.
import { TIER_COL } from '../logic/consts';
import type { Slot } from '../logic/data';
import { drawTo, px } from './gfx';

/** Icon canvas size: the 12×12 icon plus a 1-pixel grade border on each side. */
export const ICON = 14;
const INK = '#141a2e', GOLD = '#b08d57', STONE = '#4a4a5a', WOOD = '#6b4a2f', INDIGO = '#232a4a', BRASS = '#c9a24a', LAMP = '#ff8a2a', IVORY = '#efe3c8';
/** Ring gem colour by the ring's stat (ART: 冷却缩减 深靛, 技能范围 象牙白, 持续伤害强化 灯火橙). */
const GEM: Record<string, string> = { cdr: INDIGO, range: IVORY, dotUp: LAMP };

/** Each slot's picture, drawn in the 12×12 box at (0, 0). */
const ICONS: Record<Slot, (gem: string) => void> = {
  // a diagonal greatsword, crossguard sticking out both ways, point to the upper right
  weapon: () => {
    for (let k = 0; k < 7; k++) { px(4 + k, 6 - k, 2, 2, INK); px(4 + k, 6 - k, 1, 1, STONE); }
    px(2, 6, 1, 1, INK); px(3, 5, 1, 1, GOLD); px(4, 8, 1, 1, GOLD); px(5, 9, 1, 1, INK); px(2, 5, 1, 1, GOLD); px(5, 8, 1, 1, GOLD);
    px(1, 9, 2, 2, INK); px(2, 8, 1, 1, WOOD); px(1, 10, 1, 1, WOOD); px(3, 7, 1, 1, WOOD);
  },
  // a tunic with shoulders and one clasp down the front
  top: () => {
    px(1, 2, 10, 4, INK); px(2, 2, 8, 9, INK); px(2, 3, 8, 3, INDIGO); px(3, 6, 6, 4, INDIGO); px(1, 3, 1, 2, INDIGO); px(10, 3, 1, 2, INDIGO);
    px(4, 1, 4, 1, INK); px(6, 3, 1, 7, GOLD);
  },
  // trousers: a belt, two legs apart
  bottom: () => {
    px(2, 1, 8, 3, INK); px(3, 2, 6, 1, WOOD); px(2, 4, 4, 7, INK); px(6, 4, 4, 7, INK); px(3, 4, 2, 6, INDIGO); px(7, 4, 2, 6, INDIGO); px(5, 4, 2, 2, INDIGO);
  },
  // a round helmet with a visor slit, gold trim
  head: () => {
    px(3, 1, 6, 1, INK); px(2, 2, 8, 8, INK); px(3, 2, 6, 7, STONE); px(2, 9, 8, 1, GOLD); px(3, 6, 6, 1, INK); px(5, 2, 2, 4, GOLD);
  },
  // a tall boot in side view, toe to the right, dark sole
  shoes: () => {
    px(3, 1, 4, 9, INK); px(4, 1, 2, 8, WOOD); px(3, 6, 7, 4, INK); px(4, 7, 5, 2, WOOD); px(3, 10, 8, 1, INK); px(3, 9, 7, 1, INK);
  },
  // an open glove, five fingers spread, gold wrist clasp
  gloves: () => {
    px(3, 5, 6, 6, INK); px(4, 6, 4, 4, WOOD);
    for (const [x, t] of [[3, 2], [5, 1], [7, 1], [9, 3]]) { px(x, t, 1, 5 - t + 1, INK); }
    px(1, 5, 2, 3, INK); px(3, 10, 6, 1, GOLD); px(4, 9, 4, 1, GOLD);
  },
  // a slanted bracelet ring with one stud
  bracelet: () => {
    px(2, 3, 8, 2, INK); px(2, 7, 8, 2, INK); px(1, 4, 2, 4, INK); px(9, 4, 2, 4, INK);
    px(3, 4, 6, 1, GOLD); px(3, 7, 6, 1, BRASS); px(2, 5, 1, 2, GOLD); px(9, 5, 1, 2, BRASS); px(5, 2, 2, 2, BRASS);
  },
  // a thin chain bent into a U, a small lamp-orange pendant
  necklace: () => {
    for (const [x, y] of [[1, 1], [1, 3], [2, 5], [3, 6], [8, 6], [9, 5], [10, 3], [10, 1]]) px(x, y, 1, 2, GOLD);
    px(4, 7, 4, 1, GOLD); px(5, 8, 2, 3, INK); px(5, 9, 2, 1, LAMP);
  },
  // a small ring with a square stone on top, the stone coloured by the ring's stat
  ring: (gem) => {
    px(3, 5, 6, 6, INK); px(4, 6, 4, 1, GOLD); px(4, 9, 4, 1, GOLD); px(3, 7, 1, 2, GOLD); px(8, 7, 1, 2, GOLD); px(4, 7, 4, 2, '#1a1422');
    px(4, 1, 4, 4, INK); px(5, 2, 2, 2, gem);
  },
};

/** Draws a piece's icon on `ctx` (cleared first): grade border (`tier` < 0: an empty slot, only a thin 暗金 frame), the slot picture, a lock. */
export function drawGearIcon(ctx: CanvasRenderingContext2D, slot: Slot, tier: number, opts: { ring?: string; lock?: boolean } = {}): void {
  ctx.clearRect(0, 0, ICON, ICON);
  drawTo(ctx, () => {
    const edge = tier < 0 ? GOLD : TIER_COL[tier] ?? TIER_COL[0];
    px(0, 0, ICON, 1, edge); px(0, ICON - 1, ICON, 1, edge); px(0, 0, 1, ICON, edge); px(ICON - 1, 0, 1, ICON, edge);
    if (tier < 0) return;
    px(1, 1, 12, 12, '#1a1422');
    ctx.save(); ctx.translate(1, 1); ICONS[slot](GEM[opts.ring ?? ''] ?? IVORY); ctx.restore();
    if (opts.lock) { px(1, 3, 4, 3, GOLD); px(1, 1, 1, 2, GOLD); px(4, 1, 1, 2, GOLD); px(2, 1, 2, 1, GOLD); px(2, 4, 2, 1, INK); }
  });
}
