// The ways besides a direct hit that take HP off (BACKLOG 68, SPEC M3.5 4., docs/GROWTH.md 不做元素): damage over time,
// 百分比掉血, 代价 and 转嫁. The numbers come from the one damage module (logic/damage.ts); this file only applies them:
// HP, the stats (`stats().ways`), the number over the head and a kill.
import { game, W } from './state';
import { addNum } from './fx';
import { branchTally, recordCost, recordDmg } from './stats';
import { statusOf } from './status';
import { kill } from './combat';
import { pauseFloor } from './bossPause';
import { postDown } from './dojo';
import { wakeBoss } from './seat';
import { fixedDmg, heroPctCap, pctDmg } from './damage';
import { tierOf } from './afflict';
import { noteNear } from './ammo';
import { linkShare } from './bloodLink';
import { enter } from './ledger';
import { boonSpread } from './boonMage'; import { boonFell } from './boonKnife';
import { handOn } from './nest';
import { starStore } from './bloodStar';
import type { Way } from './data';
import type { Hero, Mon, NumKind } from './types';

/** A 修炼场 post with unlimited HP: it counts the number but keeps its HP (BACKLOG 41). */
const endless = (e: Mon): boolean => e.kind === 'post' && e.post?.hp === null;

/** Takes `v` (already worked out) off `e` by `way` for hero move `src`, no hit reaction; returns the HP taken. Does not kill. */
function take(e: Mon, v: number, way: Exclude<Way, 'cost'>, src: string, kind: NumKind): number {
  if (e.state === 'seated') wakeBoss(e); // like any hit, damage wakes a seated boss (BACKLOG 34)
  if (enter(e, v, way, src)) return v; // 时停 (BACKLOG 254): into the book
  const got = endless(e) ? v : Math.min(v, Math.max(0, e.hp));
  if (e.kind !== 'dummy') { recordDmg(src, got, way); noteNear(e, got); }
  if (!endless(e) && e.kind !== 'dummy') { e.hp -= v; pauseFloor(e); }
  addNum(e, v, kind);
  return got;
}
/** After `take`: a monster at 0 HP falls (a post goes down), else it is the one the HP bar shows. */
function settle(e: Mon): void {
  if (e.hp <= 0) { e.hp = 0; boonSpread(e); boonFell(e, '') /* 散箭 (BACKLOG 303) */; handOn(e); /* 毒巢 (BACKLOG 298) */ e.fx = {}; e.noted = undefined; e.coat = undefined; if (e.kind === 'post') postDown(e, -e.face); else kill(e, -e.face); }
  else if (!game.train && !game.yard) game.focus = e;
}

/**
 * Fixed damage on `e` that is not a hit (no hit-stop, stagger or combo): a damage-over-time tick (`kind` its ailment's
 * colour) or 转嫁. It can kill. Nothing while `e` is invincible. Returns the HP taken (血星 stores a bleed's, BACKLOG 114).
 */
export function fixedHit(e: Mon, v: number, way: 'dot' | 'transfer' | 'direct', src: string, kind: NumKind): number {
  if (e.dead || statusOf(e) === 'inv') return 0;
  const got = take(e, v, way, src, kind); settle(e);
  return got;
}
/** 转嫁 (BACKLOG 68; M3.6's 鲜血链接 uses it): a fixed `v` straight off `e`, no defense, no crit, no "deal more". */
export const transfer = (e: Mon, v: number, src: string): number => fixedHit(e, fixedDmg(v), 'transfer', src, 'transfer'); // the HP taken (狼牙's sip heals that much, BACKLOG 135)

/**
 * 百分比掉血 after a hit's direct damage (combat.hitTarget): `pct` of what `e` has left, capped on an elite or boss.
 * The hit that carried it decides about the kill.
 */
export function pctHit(e: Mon, pct: number, src: string, k = 1): void {
  if (e.hp <= 0 && !endless(e)) return;
  take(e, Math.round(pctDmg(e.hp, pct, tierOf(e) === 'mob' ? null : heroPctCap(src)) * k), 'pct', src, 'pct');
}

/** What a 引爆 settles (BACKLOG 288), with the direct damage of the blow that carried it: `v` more, past the defense; that blow decides about the kill. */
export function restHit(e: Mon, v: number, src: string): void { if (v > 0) branchTally.settleDmg += take(e, fixedDmg(v), 'dot', src, 'dmg'); }

/**
 * 代价 (BACKLOG 68): the hero pays `v` of their own HP, never below 1; a blood-red "-N" over the head. Returns what the
 * hero lost (`paid`) and the whole payment (`all`: with what 鲜血链接 moved onto the tied enemy).
 */
export function payCostAll(h: Hero, v: number): { paid: number; all: number } {
  if (h.hp <= 1) return { paid: 0, all: 0 };
  // 鲜血链接 (BACKLOG 94): a share of what the hero really pays (never below 1 HP) goes onto the tied enemy
  const all = Math.min(fixedDmg(v), Math.ceil(h.hp - 1)), moved = linkShare(all);
  const before = h.hp; h.hp = Math.max(1, h.hp - (all - moved));
  const paid = before - h.hp; recordCost(paid);
  if (paid > 0) addNum(h, '-' + Math.round(paid), 'cost');
  starStore(paid); // 血星 (BACKLOG 114): what the hero pays goes into the star (what the link moved, in linkShare)
  return { paid, all: paid + moved };
}
/** 代价: payCostAll, returning only what the hero lost. */
export const payCost = (h: Hero, v: number): number => payCostAll(h, v).paid;

/**
 * A fixed `v` on the hero that is not a monster's hit (镜湖: 奥娜's light, BACKLOG 113): never below 1 HP, the red number
 * over the head, counted as damage taken. Returns what was taken.
 */
export function heroFixed(h: Hero, v: number): number {
  if (h.hp <= 1) return 0;
  const before = h.hp; h.hp = Math.max(1, h.hp - fixedDmg(v));
  const lost = before - h.hp; game.stats.dmgTaken += lost; addNum(h, Math.round(lost), 'hurt');
  starStore(lost); // 血星 (BACKLOG 114): HP lost to a hit goes into the star
  return lost;
}

/** `__game.deal(i, way, v)`: `v` by `way` on monster `e` (pct: `v` is the share; cost: the hero pays `v`). */
export function deal(e: Mon | undefined, way: Way, v: number): boolean {
  const h = W.hero;
  if (way === 'cost') return !!h && payCost(h, v) > 0;
  if (!e || e.dead) return false;
  if (way === 'pct') { pctHit(e, v, 'debug'); settle(e); return true; }
  fixedHit(e, fixedDmg(v), way, 'debug', way === 'dot' ? 'bleed' : way === 'transfer' ? 'transfer' : 'dmg');
  return true;
}
