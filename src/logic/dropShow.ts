// 掉落演出 (BACKLOG 130, SPEC M5 5., docs/ART.md 特效“史诗掉落”“神器掉落”): a 史诗 lands → a gold pillar of light up to the
// top of the view, a 星鸣, and the game slowed to `view.slowEpic.scale` for `view.slowEpic.time` s of real time (the hero
// still acts: nothing is locked, so stats().maxLock does not move); a 神器 lands → a thin pink pillar and a lighter bell, no
// slow-down. Each pillar stays until the piece is picked up. 史诗 dropped in the same step (several at once) slow the game
// once; each still has its own pillar and chime. A piece picked up before it ever lands is shown on pickup instead.
// M5.5 (SPEC 1b): the landing also flashes the whole screen (完美格挡's flash), spreads a 史诗金 ring on the floor, and while
// the slow-down runs (and `yield.back` s after) the banner, merged numbers and 升级 step back to `yield.alpha`.
import { game, sfx, W } from './state';
import { screenFlash } from './guard';
import type { Item } from './types';

/** The grades with a show: 神器 3, 史诗 4. */
export const SET_TIER = 3, EPIC_TIER = 4;
const show = { left: 0, n: 0, batch: NaN, since: Infinity };
/** The 史诗金 rings spreading on the floor where a 史诗 landed: `left` real s of `view.epicRing.time`. */
export interface EpicRing { x: number; y: number; left: number }
const rings: EpicRing[] = [];
/**
 * Tests (`__game.holdEpic`): freeze the game on the very step a 史诗's slow-down starts, so that frame can be looked at;
 * `ring` > 0 (`__game.holdRing(k)`): freeze it again once a landing ring has spread that far (0–1), for a shot of the ring.
 */
export const holdEpic = { on: false, ring: 0 };

/** A new run or room (and tests): no slow-down running. `n` (how many slow-downs played) is kept until `all`. */
export function resetDropShow(all = false): void { show.left = 0; show.batch = NaN; show.since = Infinity; rings.length = 0; if (all) show.n = 0; }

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
  rings.push({ x: it.x, y: it.y, left: W.D.view.epicRing.time });
  if (it.batch === show.batch) return; // another 史诗 of this drop already slowed the game
  show.batch = it.batch ?? NaN; show.left = W.D.view.slowEpic.time; show.since = 0; show.n++;
  screenFlash(W.D.view.epicFlash);
  if (holdEpic.on) { holdEpic.on = false; game.frozen = true; }
}

/** Each step of real time `dt`: the slow-down runs out on real time (like 完美格挡's, logic/guard.ts guardReal). */
export function dropShowReal(dt: number): void {
  if (show.left > 0) show.left = Math.max(0, show.left - dt); else show.since += dt;
  for (const r of rings) r.left -= dt;
  for (let i = rings.length - 1; i >= 0; i--) if (rings[i].left <= 0) rings.splice(i, 1);
  if (holdEpic.ring > 0 && rings.some((r) => ringK(r) >= holdEpic.ring)) { holdEpic.ring = 0; game.frozen = true; }
}
/** How far a ring has spread (0 as it lands, 1 at radius `view.epicRing.r`). */
export const ringK = (r: EpicRing): number => 1 - r.left / W.D.view.epicRing.time;
/** The rings spreading now (the renderer: radius `view.epicRing.r` × how far through). */
export const epicRings = (): readonly EpicRing[] => rings;
/**
 * The opacity of the words that step back for a 史诗 (the banner, merged numbers, 升级): `yield.alpha` while the slow-down
 * runs, back to 1 over `yield.back` real s after it; 1 otherwise.
 */
export function yieldAlpha(): number {
  const Y = W.D.view.yield;
  if (show.left > 0) return Y.alpha;
  if (show.since >= Y.back) return 1;
  return Y.alpha + (1 - Y.alpha) * (show.since / Y.back);
}
/** The factor the game's time is multiplied by for the slow-down (1 when none). */
export const dropShowScale = (): number => (show.left > 0 ? W.D.view.slowEpic.scale : 1);

/** state().slowmo: seconds of the 史诗 slow-down left (real time), its factor, and how many have played. */
export const slowmoNow = (): { left: number; scale: number; n: number } => ({ left: show.left, scale: dropShowScale(), n: show.n });
/** state().epicShow (SPEC M5.5 1b): the rings spreading, the yield opacity now. */
export const epicShowNow = (): { rings: number; yieldA: number } => ({ rings: rings.length, yieldA: yieldAlpha() });

/** The pillar's size by grade (docs/ART.md 史诗掉落 / 神器掉落 M5.5): width, core width, star size, height as a share of the view. */
export function pillarSize(tier: number): { w: number; core: number; star: number; h: number } {
  const P = W.D.view.pillar;
  return tier === EPIC_TIER ? { w: P.epic.w, core: P.epic.core, star: P.epic.star, h: 1 } : { w: P.set.w, core: 0, star: 0, h: P.set.h };
}

export interface Pillar { id: number; tier: number; x: number; y: number }
/** The pillars standing (state().pillars and the renderer): every 史诗 and 神器 on the floor that has landed. */
export function pillarsNow(): Pillar[] {
  return W.items.filter((it) => it.shown && !it.got).map((it) => ({ id: it.v, tier: tierOf(it), x: it.x, y: it.y }));
}

/** Which edges of a view showing world x `left`..`left + w` point at a 史诗 lying off it (BACKLOG 160): its floor y, the nearest one a side. */
export function epicEdges(left: number, w: number): { side: -1 | 1; y: number }[] {
  const off = pillarsNow().filter((p) => p.tier === EPIC_TIER);
  const l = off.filter((p) => p.x < left).sort((a, b) => b.x - a.x)[0], r = off.filter((p) => p.x > left + w).sort((a, b) => a.x - b.x)[0];
  return [...(l ? [{ side: -1 as const, y: l.y }] : []), ...(r ? [{ side: 1 as const, y: r.y }] : [])];
}

/** The result's loot row (docs/ART.md 结算的掉落): 'epic' a gold frame and a star at its head, 'set' the 神器 pink; '' as before. */
export const lootMark = (tier: number): 'epic' | 'set' | '' => (tier === EPIC_TIER ? 'epic' : tier === SET_TIER ? 'set' : '');
