// 圣能 (BACKLOG 321, SPEC M11 9., docs/CLASS.md 圣骑士): 祈祷 held (logic/held.ts) puts on one stage after another, each of which runs out on its own, the oldest first. For each he deals more
// and takes less; with all of them every blow of his is followed a moment later by a ray of light on whoever it struck. HP lost to a blow while he prays, and they all go out at once;
// what misses him, what he holds off behind his shield, what a ward takes and what eats at him by itself (poison, fire) leave them be. Numbers: `paladin.core.holy` in data/branches.json.
import { game, sfx, W } from './state';
import { altarSpec, resetAltar } from './altar';
import { branchData, takesPassives } from './branch';
import { heroStats } from './heroStats';
import { faithTime } from './damage';
import { hitTarget } from './combat';
import { branchTally, fighting } from './stats';
import { burst } from './fx';
import { heldNow } from './held';
import { isExtra } from './sets';
import { stageSpan, stagesRise, resetPaladinGear, veil } from './paladinGear'; import { resetWard } from './aegis'; import { resetSanctum, sanctumGlow } from './sanctum';
import type { BranchData } from './data';
import type { Hero, Mon } from './types';

const STAR = '#fff6d8', DAWN = '#f2b48a', RAY = 'holy';
type Core = NonNullable<NonNullable<BranchData['core']>['holy']>;
/** What a 圣骑士 has; null for anybody else. */
export const holyCore = (): Core | null => branchData()?.core?.holy ?? null;
/** `left`: s left of each stage, the oldest first; `litAt`, `outAt`, `out`: when one was last put on, when they were last blown out and how many (the drawing). */
const S = { left: [] as number[], litAt: -Infinity, outAt: -Infinity, out: 0 };
/** Rays on their way, and those just come down (the drawing). */
interface Ray { m: Mon; t: number; cast: number }
let rays: Ray[] = [], seen: { x: number; y: number; h: number; at: number }[] = [];
/** A new run, another branch, 一键复位: none. */
export function resetHoly(): void { Object.assign(S, { left: [], litAt: -Infinity, outAt: -Infinity, out: 0 }); rays = []; seen = []; resetWard(); resetSanctum(); resetAltar(); resetPaladinGear(); }

/** How long a stage stays: 信仰 makes it longer, 烛台 too (BACKLOG 338). */
export const stageTime = (C: Core): number => faithTime(stageSpan(C.time), heroStats().fai);
/** How many of `max` are on; s left of the next to go out and what share of its time that is; s since one was put on, since they were blown out and how many were. Null: no 圣骑士. */
export function holyNow(): { n: number; max: number; left: number; share: number; sinceLit: number; sinceOut: number; out: number } | null {
  const C = holyCore(); if (!C) return null; const left = S.left[0] ?? 0;
  return { n: S.left.length, max: C.n, left, share: Math.min(1, left / stageTime(C)), sinceLit: game.atime - S.litAt, sinceOut: game.atime - S.outAt, out: S.out };
}
/** Stages that move `key` has the good of: none where it is another branch's skill. */
export const stagesFor = (key?: string | null): number => (holyCore() && takesPassives(key) ? S.left.length : 0);
/** What he deals more; what comes off a blow he takes. */
export const holyUp = (): number => (holyCore()?.up ?? 0) * S.left.length;
export const holyTaken = (): number => (holyCore()?.taken ?? 0) * S.left.length;

/** So many as they are just after a beat: the last has its whole time, each before it a little less, so that they go out one by one. */
const fresh = (C: Core, n: number): number[] => Array.from({ length: n }, (_, i) => stageTime(C) - C.gap * (n - 1 - i));
/** One beat of 祈祷: a stage more, unless all of them are on, and those there were as good as new. `prayed`: he is praying indeed (晨祷 5 件, BACKLOG 338). */
export function holyBeat(h: Hero, prayed = false): void {
  const C = holyCore(); if (!C) return; const was = S.left.length; S.left = fresh(C, Math.min(C.n, S.left.length + 1)); S.litAt = game.atime; branchTally.beats++;
  sfx('beat', { step: S.left.length - 1 }); W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: 5, vr: 70 + 25 * S.left.length, life: 0.3, max: 0.3, col: DAWN }); sanctumGlow(h); stagesRise(S.left.length - was); if (prayed && S.left.length >= C.n) veil(h);
}
/** All of them at once (祈祷 in 行走圣坛, BACKLOG 335). */
export function holyFull(): void { const C = holyCore(); if (!C) return; const was = S.left.length; S.left = fresh(C, C.n); S.litAt = game.atime; stagesRise(C.n - was); if (W.hero) veil(W.hero); }
/** The stages as they would be after `n` beats (tests, scripts/balance). */
export function setStages(n: number): void { const C = holyCore(); S.left = C ? fresh(C, Math.min(n, C.n)) : []; }
/** A blow took `lost` HP (logic/combat.ts): in the middle of 祈祷 that puts them all out; in 行走圣坛, where he is always at it, one (BACKLOG 335). */
export function holyStruck(lost: number): void {
  if (altarSpec()) { if (lost > 0 && S.left.length) { S.left.shift(); S.out = 1; S.outAt = game.atime; sfx('beatOff'); } return; }
  if (lost <= 0 || heldNow()?.k !== 'pray' || W.hero?.state !== 'charge' /* (a second blow in the same step: he is out of it already) */) return; sfx('beatOff'); if (!S.left.length) return;
  branchTally.snuffed++; S.out = S.left.length; S.outAt = game.atime; S.left = [];
  const h = W.hero; if (h) for (const c of [DAWN, '#cfc8cc']) burst(h.x - h.face * 4, h.y, h.z + 44, 5 * S.out, c, 110, 0.5, 2);
}

/** A blow of his own has landed on `m` (logic/combat.ts): with all the stages on, a ray to come. It brings no other, and another branch's skill none. */
export function holyHit(m: Mon, key: string, cast: number): void {
  const C = holyCore(); if (!C || S.left.length < C.n || m.dead || isRay(key) || key === 'sanctum' /* (the floor's own light brings none, BACKLOG 330) */ || isExtra(key) || !takesPassives(key)) return; rays.push({ m, t: C.ray.after, cast });
}
/** A ray's own hit: part of the blow before it, no blow of its own. */
export const isRay = (key: string): boolean => key === RAY;
/** Where rays have just come down, s ago. */
export const raysNow = (): { x: number; y: number; h: number; t: number }[] => seen.map((q) => ({ ...q, t: game.atime - q.at }));

/** Each step: the stages run out, the rays come down. */
export function holyTick(h: Hero, dt: number): void {
  const C = holyCore(); if (!C) { if (S.left.length || rays.length) resetHoly(); return; }
  if (fighting()) branchTally.stageT += dt * S.left.length;
  if (S.left.length) S.left = S.left.map((v) => v - dt).filter((v) => v > 1e-9);
  if (seen.length) seen = seen.filter((q) => game.atime - q.at < 0.3);
  if (!rays.length) return; for (const q of rays) q.t -= dt; const due = rays.filter((q) => q.t <= 1e-9); if (!due.length) return; rays = rays.filter((q) => q.t > 1e-9);
  for (const { m, cast } of due) {
    if (m.dead || m.remove || !W.ents.includes(m)) continue; seen.push({ x: m.x, y: m.y, h: m.z + m.h, at: game.atime });
    hitTarget(h, m, { mult: C.ray.mult, light: true, still: true, stop: 0, flash: 0.05 }, h.x, RAY, cast); burst(m.x, m.y, m.z + m.h * 0.5, 4, STAR, 90, 0.25, 2);
  }
}
