// 掉落演出 (BACKLOG 130, SPEC M5 5., docs/ART.md 特效“史诗掉落”“神器掉落”): a 史诗 lands → a gold pillar of light up to the
// top of the view, a 星鸣, and the game slowed to `view.slowEpic.scale` for `view.slowEpic.time` s of real time (the hero
// still acts: nothing is locked, so stats().maxLock does not move); a 神器 lands → a thin pink pillar and a lighter bell, no
// slow-down. Each pillar stays until the piece is picked up. 史诗 dropped in the same step (several at once) slow the game
// once; each still has its own pillar and chime. A piece picked up before it ever lands is shown on pickup instead.
import { game, sfx, W } from './state';
import type { Item } from './types';

/** The grades with a show: 神器 3, 史诗 4. */
export const SET_TIER = 3, EPIC_TIER = 4;
const show = { left: 0, n: 0, batch: NaN };
/** Tests (`__game.holdEpic`): freeze the game on the very step a 史诗's slow-down starts, so that frame can be looked at. */
export const holdEpic = { on: false };

/** A new run or room (and tests): no slow-down running. `n` (how many slow-downs played) is kept until `all`. */
export function resetDropShow(all = false): void { show.left = 0; show.batch = NaN; if (all) show.n = 0; }

const tierOf = (it: Item): number => (it.k === 'eq' ? W.D.equipment[it.v]?.tier ?? -1 : -1);

/** dropItem: marks a 史诗 or 神器 with the step it was dropped in (`game.time` is the same through one step). */
export function markDrop(it: Item): void { if (tierOf(it) >= SET_TIER) it.batch = game.time; }

/** The piece has come to rest (or is picked up before it did): its pillar stands, its sound plays, a 史诗 slows the game. */
export function landed(it: Item): void {
  if (it.shown) return;
  const t = tierOf(it); if (t < SET_TIER) return;
  it.shown = true;
  if (t === SET_TIER) { sfx('bell'); return; }
  sfx('star');
  if (it.batch === show.batch) return; // another 史诗 of this drop already slowed the game
  show.batch = it.batch ?? NaN; show.left = W.D.view.slowEpic.time; show.n++;
  if (holdEpic.on) { holdEpic.on = false; game.frozen = true; }
}

/** Each step of real time `dt`: the slow-down runs out on real time (like 完美格挡's, logic/guard.ts guardReal). */
export function dropShowReal(dt: number): void { if (show.left > 0) show.left = Math.max(0, show.left - dt); }
/** The factor the game's time is multiplied by for the slow-down (1 when none). */
export const dropShowScale = (): number => (show.left > 0 ? W.D.view.slowEpic.scale : 1);

/** state().slowmo: seconds of the 史诗 slow-down left (real time), its factor, and how many have played. */
export const slowmoNow = (): { left: number; scale: number; n: number } => ({ left: show.left, scale: dropShowScale(), n: show.n });

export interface Pillar { id: number; tier: number; x: number; y: number }
/** The pillars standing (state().pillars and the renderer): every 史诗 and 神器 on the floor that has landed. */
export function pillarsNow(): Pillar[] {
  return W.items.filter((it) => it.shown && !it.got).map((it) => ({ id: it.v, tier: tierOf(it), x: it.x, y: it.y }));
}

/** The result's loot row (docs/ART.md 结算的掉落): 'epic' a gold frame and a star at its head, 'set' the 神器 pink; '' as before. */
export const lootMark = (tier: number): 'epic' | 'set' | '' => (tier === EPIC_TIER ? 'epic' : tier === SET_TIER ? 'set' : '');
