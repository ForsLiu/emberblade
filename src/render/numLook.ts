// How a number over a head looks (BACKLOG 68, docs/ART.md 伤害数字的四种样子): the one function that picks its colour,
// size and mark from what kind of number it is, so the four ways of taking HP off read apart at a glance. None of these
// is a status-outline colour (docs/PILLARS.md 状态提示).
import type { NumKind } from '../logic/types';
import type { Ailment } from '../logic/data';

/** docs/ART.md 异常状态 colours: the icons and particles (render/ailments.ts) and the damage-over-time numbers. */
export const AIL_COL: Record<Ailment, string> = { slow: '#bcd7ff', freeze: '#bcd7ff', bind: '#bcd7ff', bleed: '#b3202a', burn: '#ff8a2a', poison: '#b6e04a', break: '#b08d57' };

/**
 * `size` in logical px before the pop; `mark` 'diamond' puts a 3×3 starlight-gold diamond left of the number (百分比掉血);
 * `edge` the text's outline colour (default the near-black one); `life` s before it has faded out (default 0.95).
 */
export interface NumLook { col: string; size: number; mark?: 'diamond'; edge?: string; life?: number }

/** Direct damage's size; a damage-over-time tick is one size smaller, a crit one larger (docs/ART.md). */
const DIRECT = 9, SMALL = 7;
const LOOK: Record<NumKind, NumLook> = {
  // direct damage: the hero's yellow, a crit orange and larger, a monster's hit on the hero red
  dmg: { col: '#ffd23f', size: DIRECT }, crit: { col: '#ff7a2a', size: 12 }, hurt: { col: '#ff4d4d', size: 10 },
  // damage over time: the ailment's own colour, one size smaller
  bleed: { col: AIL_COL.bleed, size: SMALL }, burn: { col: AIL_COL.burn, size: SMALL }, poison: { col: AIL_COL.poison, size: SMALL },
  // 百分比掉血: ivory, as large as direct damage, a starlight-gold diamond on its left
  pct: { col: '#efe3c8', size: DIRECT, mark: 'diamond' },
  // 代价 (the hero's own HP, small "-N" over the hero) and 转嫁 (on the enemy, as large as direct damage): blood red
  cost: { col: '#b3202a', size: SMALL }, transfer: { col: '#b3202a', size: DIRECT },
  // 闪避 (BACKLOG 69): not a number; small ivory words outlined in deep indigo, floating up for 0.5 s
  dodge: { col: '#efe3c8', size: SMALL, edge: '#232a4a', life: 0.5 },
  lvup: { col: '#ffd36b', size: 11 }, heal: { col: '#6dff9a', size: DIRECT }, mp: { col: '#7ab8ff', size: DIRECT },
  gold: { col: '#ffe066', size: DIRECT }, note: { col: '#efe6d8', size: SMALL }, brk: { col: '#fff6d8', size: 13 },
};
export const numLook = (k: NumKind): NumLook => LOOK[k];
