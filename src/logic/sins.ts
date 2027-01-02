// 罪状 and 罪匣 (BACKLOG 322, SPEC M11 9., docs/CLASS.md 惩戒骑士): five things somebody can have against them, told from what is on them, whoever put it there; each is counted once and none is used up.
// For each a 惩戒骑士 deals more, and his 惩戒 (a blow marked `punish`: 盾砸, 盾击, 重锤 as it lands; 夜劈, 开匣, 化身) more again; such a blow draws a mouthful of 长夜 for each into the box on his back,
// and puts 虚弱 on whoever it struck. Whom a chain or 恐惧 cannot hold has it written down all the same (`noted`, logic/afflict.ts). Numbers: `judge.core.sins` in data/branches.json.
import { game, sfx, W } from './state';
import { inert } from './consts';
import { afflict, has } from './afflict';
import { branchData, isSkillKey, skillSpec, takesPassives } from './branch';
import { branchTally } from './stats';
import { fellsFill, resetJudgeGear, sinWorth } from './judgeGear'; import { resetSinArts } from './sinArts'; import { resetSentence } from './sentence'; import { leaks, nightOn, nightTick, resetNight } from './night';
import type { BranchData } from './data';
import type { Hero, Mon } from './types';

/** In the order of the locks over their heads (docs/ART.md 罪状). Poison, bleeding and being slowed are none of them. */
export const SINS = ['feeble', 'break', 'bind', 'burn', 'fear'] as const;
export type Sin = (typeof SINS)[number];
type Core = NonNullable<NonNullable<BranchData['core']>['sins']>;
/** What a 惩戒骑士 has; null for anybody else. */
export const sinCore = (): Core | null => branchData()?.core?.sins ?? null;
const noted = (e: Mon, s: Sin): { age: number } | undefined => (s === 'bind' || s === 'fear' ? e.noted?.[s] : undefined);
export const sinOn = (e: Mon, s: Sin): boolean => has(e, s) || !!noted(e, s);
/** s since `s` was put on `e` (the lock snapping shut). */
export const sinAge = (e: Mon, s: Sin): number => Math.min(e.fx?.[s]?.age ?? Infinity, noted(e, s)?.age ?? Infinity);
export const sinsOn = (e: Mon): Sin[] => SINS.filter((s) => sinOn(e, s));
export function countSins(e: Mon): number { let n = 0; if (e.fx || e.noted) for (const s of SINS) if (sinOn(e, s)) n++; return n; }

/** What he deals `t` more for what is against it (a blow, and what goes on hurting as it is put on); none by another branch's skill (logic/damage.ts asks that). */
export const sinsUp = (t: Mon | null): number => { const C = t && sinCore(); return C ? sinWorth(C.up) /* 铁律 3 件 (BACKLOG 339) */ * countSins(t) : 0; };
/** … and a blow of 惩戒 by move `key` on top of it. */
export const punishUp = (t: Mon, key: string): number => { const C = sinCore(); return C && takesPassives(key) ? C.more * countSins(t) : 0; };

/** How many of the `n` against somebody make a blow of 处刑 (`sin`) heavier: all, for a 惩戒骑士 (BACKLOG 331). */
export const sinsFor = (key: string, n: number): number => (sinCore() && takesPassives(key) ? n : 0);

/** One thread of 长夜 on its way from whom it was drawn out of (the drawing). */
export interface Wisp { x: number; y: number; n: number; at: number }
/** `v`: what is in the box; `on`, `ns`: the blow of 惩戒 under way and how many each it struck had against them, `drew` what it has drawn so far. */
const S = { v: 0, on: '', ns: [] as number[], drew: 0, gainAt: -Infinity, fullAt: -Infinity };
let wisps: Wisp[] = [];
/** A new run (陨落, back to 落星镇), another branch, 一键复位: an empty box. Another room leaves it be. */
export function resetSins(): void { Object.assign(S, { v: 0, on: '', ns: [], drew: 0, gainAt: -Infinity, fullAt: -Infinity }); wisps = []; resetNight(); resetSinArts(); resetSentence(); resetJudgeGear(); }
/** What is in the box, of how much; s since something last went in, and since it was full. Null: no 惩戒骑士. */
export function boxNow(): { v: number; max: number; full: boolean; sinceGain: number; sinceFull: number } | null {
  const C = sinCore(); return C && { v: S.v, max: C.box.max, full: S.v >= C.box.max - 1e-9, sinceGain: game.atime - S.gainAt, sinceFull: game.atime - S.fullAt };
}
/** So much in it (the 夜罚者's runs out: logic/night.ts; tests, scripts/balance). */
export function setBox(v: number): void { const C = sinCore(); S.v = C ? Math.max(0, Math.min(C.box.max, v)) : 0; }
/** What one blow draws that struck people with `ns` against them: all for the one with the most, a share for each of the others. */
export const drawnBy = (C: Core, ns: readonly number[]): number => { const top = Math.max(0, ...ns); return C.box.each * (top + C.box.rest * (ns.reduce((a, b) => a + b, 0) - top)); };

/** A blow of 惩戒 has landed on `m`, who had `n` against them before it (logic/combat.ts). */
export function punishLands(m: Mon, key: string, cast: number, n: number): void {
  const C = sinCore(); if (!C || !takesPassives(key)) return; branchTally.punishes++; branchTally.sins += n; if (!n) return;
  const on = `${key}:${cast}:${game.atime}`; if (S.on !== on) Object.assign(S, { on, ns: [], drew: 0 }); S.ns.push(n);
  const all = drawnBy(C, S.ns), more = all - S.drew; S.drew = all; putIn(C, more);
  wisps.push({ x: m.x, y: m.y - m.z - m.h * 0.55, n, at: game.atime }); sfx('drawNight');
}
function putIn(C: Core, v: number): void {
  const was = S.v; S.v = Math.min(C.box.max, S.v + v); branchTally.drawn += S.v - was; S.gainAt = game.atime;
  if (S.v >= C.box.max && was < C.box.max) { S.fullAt = game.atime; if (!nightOn()) sfx('boxFull'); }
}
/** 宣判 (BACKLOG 336): so many s more of the 夜罚者. */
export function feedNight(secs: number): void { const C = sinCore(); if (C && nightOn()) putIn(C, secs * leaks(C.night)); }
/** Move `key`, number `cast`, has felled somebody: 处刑 puts a mouthful more into it (BACKLOG 331), with 铁律 half of it (BACKLOG 339). */
export function sinFells(key: string, cast: number): void { const C = sinCore(), f = isSkillKey(key) ? skillSpec(key)?.fells : undefined; if (C && f && takesPassives(key)) putIn(C, fellsFill(f.box, cast)); }
/** … and it is the worse for it: 虚弱. */
export function punishMarks(m: Mon, key: string): void { if (sinCore() && takesPassives(key)) afflict(m, 'feeble', key); }

/** How long a thread of it takes to his back, s. */
export const WISP = 0.42;
export const wispsNow = (): readonly Wisp[] => wisps;
/** Each step: the 夜罚者's box runs out; a lock that has just snapped shut is heard; the threads that have come in are gone. */
export function sinsTick(h: Hero, dt: number): void {
  nightTick(h, dt); if (!sinCore()) { if (S.v || wisps.length || nightOn()) resetSins(); return; } if (wisps.length) wisps = wisps.filter((q) => game.atime - q.at < WISP);
  let more = false; for (const m of W.ents) { if (m.dead || inert(m.kind)) continue; const n = countSins(m); if (n > (m.sinned ?? 0)) more = true; m.sinned = n; } if (more) sfx('sinShut');
}
/** What the nearest enemy with anything against it has (the HUD's box of words); 0: nobody has. */
export function nearestSins(h: Hero): number {
  let best = 0, d = Infinity; for (const m of W.ents) { if (m.dead || m.remove || inert(m.kind)) continue; const q = Math.abs(m.x - h.x), n = q < d ? countSins(m) : 0; if (n) { best = n; d = q; } } return best;
}
