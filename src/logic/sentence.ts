// 宣判 (BACKLOG 336, SPEC M11 三个觉醒, docs/CLASS.md 惩戒骑士的觉醒技): 惩戒骑士's 觉醒技 on the shared frame (logic/awake.ts). While it is on whoever a blow of 惩戒 strikes hands on what is against him: everybody within `r`
// has each of his own 罪状 written down that they had not (`passSins`; the same one hands on once in `gap` s, and what was handed on is never handed on again). 化身 needs no more than `least` in the box, and as the 夜罚者 each
// one written down puts `secs` more of it back. Any other blow on somebody with nothing against him puts 虚弱 on him; 破甲斩 sends a wave out of the cut, 审讯锁链 goes all round, 焚罪 takes everybody, 处刑 `rest` of itself to
// whoever near has something against him, a 完美举盾 writes three down at once. Pressed again: 末日审判, a blade out of the sky, on everybody in the picture, harder for every 罪状 there is as it comes down; 灼罪 on all it struck.
// Numbers: data/skills.json `sentence`.
import { game, sfx, W } from './state';
import { inert, VW } from './consts';
import { burst, dbgPush, shake } from './fx';
import { afflict } from './afflict';
import { awakeNow, recordReact } from './awake';
import { skillSpec, takesPassives } from './branch';
import { hitTarget } from './combat';
import { strikeSpots } from './choice';
import { ENDINGS } from './endings';
import { boxLeast } from './judgeGear';
import { bigOf, rangeK } from './pace';
import { spawnWaveP } from './projectiles';
import { countSins, feedNight, sinOn, SINS, type Sin } from './sins';
import { statusOf } from './status';
import { inEllipse } from './zones';
import type { HitSpec, SkillKey, SkillSpec } from './data';
import type { Attacker, Hero, Mon } from './types';

export type SentenceSpec = NonNullable<NonNullable<SkillSpec['awaken']>['sentence']>;
export type Doom = NonNullable<NonNullable<SkillSpec['unleash']>['doom']>;
/** One 罪状 on its way from one to another: since when, where from, to whom; written down as it gets there, `secs` more of the 夜罚者 with it. `i`: the how-manieth from the same one to the same one. */
export interface Handed { x: number; y: number; from: Mon; m: Mon; s: Sin; at: number; i: number; secs: number; fly: number }
/** 末日审判 come down: when (game time), where, of how many 罪状, who was under it, whom it struck. */
export interface Doomed { at: number; x: number; y: number; face: number; n: number; on: readonly Mon[] }
/** What is left of a 处刑: from where, how far, when it reaches them, how hard, whom the sword itself had. */
export interface Rest { x: number; y: number; r: number; face: number; at: number; cast: number; hit: HitSpec; own: HitSpec; k: number; yScale: number; had: ReadonlySet<Mon> }
const S = { handed: [] as Handed[], /** which are on their way to whom, a bit each */ due: new WeakMap<Mon, number>(), /** when each last handed on */ last: new WeakMap<Mon, number>(), passAt: -Infinity, rests: [] as Rest[], /** whom the move under way has struck */ had: { cast: -1, on: new Set<Mon>() }, /** the last that went off (the drawing) */ rested: null as { r: Rest; at: number; on: Mon[] } | null, guardAt: null as { m: Mon; at: number } | null, run: null as { R: Doom; k: SkillKey; cast: number } | null, doomed: null as Doomed | null };
/** A new run, another room, another branch: nothing on its way. */
export function resetSentence(): void { Object.assign(S, { handed: [], due: new WeakMap(), last: new WeakMap(), passAt: -Infinity, rests: [], had: { cast: -1, on: new Set() }, rested: null, guardAt: null, run: null, doomed: null }); }

/** The state's data while it is on, else null. */
export const sentenceSpec = (): SentenceSpec | null => { const a = awakeNow(); return a ? skillSpec(a.key)?.awaken?.sentence ?? null : null; };
/** Skill `k`'s cooldown is multiplied by this now (sets.ts skillCd). */
export const sentenceCd = (k: string): number => sentenceSpec()?.cd[k] ?? 1;
/** What must be in the box for 化身 (logic/night.ts): 空匣子's (BACKLOG 339), or the state's if that is less; null: it must be full. */
export const leastBox = (): number | null => { const a = sentenceSpec()?.least ?? null, b = boxLeast(); return a === null ? b : b === null ? a : Math.min(a, b); };
export const handedNow = (): readonly Handed[] => S.handed;
export const doomedNow = (): Doomed | null => S.doomed;

const there = (m: Mon): boolean => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind);
const near = (at: { x: number; y: number }, m: Mon, r: number, yScale: number): boolean => inEllipse({ x: at.x, y: at.y, rx: r, ry: r * yScale }, at.x + Math.sign(m.x - at.x) * Math.max(0, Math.abs(m.x - at.x) - m.w / 2), m.y);
/** `s` is on `m` only as another handed it on. */
const second = (m: Mon, s: Sin): boolean => !!(m.fx?.[s] ?? (s === 'bind' || s === 'fear' ? m.noted?.[s] : undefined))?.handed;
/** `s` written down against `m` at second hand, for as long as the skill that lays it would. No lock is heard for it. */
function write(m: Mon, s: Sin, secs?: number): void { afflict(m, s, KEY, secs); const f = m.fx?.[s], q = s === 'bind' || s === 'fear' ? m.noted?.[s] : undefined; if (f) f.handed = true; if (q) q.handed = true; m.sinned = countSins(m); }
const KEY = 'sentence', bit = (s: Sin): number => 1 << SINS.indexOf(s);

/** A blow of 惩戒 by move `key` has landed on `m`, `brings`: 虚弱 with it (combat.hitTarget, felled by it or not): what is his own sets out to all about him. */
export function passSins(m: Mon, key: string, brings: boolean): void {
  const C = sentenceSpec(); if (!C || !takesPassives(key) || game.atime - (S.last.get(m) ?? -Infinity) < C.gap - 1e-9) return;
  const own = SINS.filter((s) => (brings && s === 'feeble') || (sinOn(m, s) && !second(m, s))); if (!own.length) return; let any = false; const r = C.r * rangeK(KEY);
  for (const o of W.ents) {
    if (o === m || !there(o) || statusOf(o) === 'inv' || !near(m, o, r, C.yScale)) continue; let due = S.due.get(o) ?? 0, i = 0;
    for (const s of own) if (!sinOn(o, s) && !(due & bit(s))) { due |= bit(s); any = true; S.handed.push({ x: m.x, y: m.y - m.z - m.h, from: m, m: o, s, at: game.atime, i: i++, secs: C.secs, fly: C.fly }); } S.due.set(o, due);
  }
  if (any) { S.last.set(m, game.atime); S.passAt = game.atime; recordReact(key); sfx('sinPass'); }
}
/** Those that are there: written down, if nothing of the kind has come before them. */
function arrive(): void {
  if (!S.handed.length) return; const C = skillSpec(KEY)?.awaken?.sentence;
  S.handed = S.handed.filter((q) => { if (game.atime - q.at < q.fly - 1e-9) return true; S.due.set(q.m, (S.due.get(q.m) ?? 0) & ~bit(q.s)); if (there(q.m) && !sinOn(q.m, q.s)) { write(q.m, q.s, C?.time[q.s]); if (sinOn(q.m, q.s)) feedNight(q.secs); } return false; });
}
/** Any blow of his, move `key`, has landed on `m` and left its own on him: nothing against him still, and it is 虚弱. What a 完美举盾 sent back writes its three down. */
export function firstSin(m: Mon, key: string): void { const C = sentenceSpec(), h = W.hero; if (!C || skillSpec(key)?.awaken || !there(m)) return; if (h?.mkey === key) { if (S.had.cast !== h.cast) S.had = { cast: h.cast, on: new Set() }; S.had.on.add(m); } if (key === 'guard') three(C, m); else if (!countSins(m) && afflict(m, 'feeble', KEY)) recordReact('first'); }
function three(C: SentenceSpec, m: Mon): void { for (const s of C.guard) afflict(m, s, KEY); S.guardAt = { m, at: game.atime }; recordReact('guard'); }
/** A 完美举盾: whoever struck the shield has three against him there and then. */
export function sentenceGuard(by: Attacker): void { const C = sentenceSpec(), m = by as Mon; if (C && W.ents.includes(m) && there(m)) three(C, m); }

/** 破甲斩's cut is made: a wave goes out of it, past those the sword had. 处刑's: in a moment whoever near has something against him and was not under it has a share of it. */
export function sentenceBlow(h: Hero, struck: HitSpec): void {
  const C = sentenceSpec(); if (!C || (h.mkey !== 'sunder' && h.mkey !== 'verdict')) return; const had = new Set<Mon>(S.had.cast === h.cast ? S.had.on : []); // (as it is now: whom 铁律's split strikes after is not added, BACKLOG 339)
  if (h.mkey === 'sunder') { spawnWaveP(h, C.wave, 'sinCut', 'sunder'); const p = W.projs.at(-1); if (p?.k === 'wave') for (const m of had) p.hit.add(m); return; }
  const big = bigOf(h); S.rests.push({ x: h.x + h.face * C.rest.at * big, y: h.y, r: C.rest.r * big, face: h.face, at: game.atime + C.rest.t, cast: h.cast, hit: struck, own: C.rest.hit, k: C.rest.k, yScale: C.yScale, had });
}
/** … that moment is come. No 惩戒, no 重击; whom it fells gives the box nothing. */
function restHits(h: Hero, q: Rest): void {
  dbgPush(q.x - q.r, q.x + q.r, q.y, q.r * q.yScale, 0, 90, 0, 0.25); const on: Mon[] = [];
  for (const m of [...W.ents]) {
    if (!there(m) || q.had.has(m) || statusOf(m) === 'inv' || !near(q, m, q.r, q.yScale)) continue; const n = countSins(m); if (!n) continue;
    if (hitTarget(h, m, { ...q.own, mult: restMult(q.hit, q.k, n) }, q.x, 'verdict', q.cast)) on.push(m);
  }
  S.rested = { r: q, at: game.atime, on }; if (on.length) shake(2);
}
/** What is left of a 处刑 on somebody with `n` against him. */
export const restMult = (b: HitSpec, k: number, n: number): number => ((b.mult ?? 1) + (b.sin ?? 0) * n) * k;
/** For the drawing: when something was last handed on; the last of a 处刑; the last 完美举盾. */
export const passedAt = (): number => S.passAt;
export const restNow = (): typeof S.rested => S.rested;
export const guardedNow = (): typeof S.guardAt => S.guardAt;
/** The hero used skill `k` (logic/hero.ts): it takes part. */
export function sentenceReact(k: string): void { if (sentenceSpec() && !skillSpec(k)?.awaken) recordReact(k); }
/** The state has just been opened. */
export function sentenceOpen(): void { if (sentenceSpec()) { S.last = new WeakMap(); sfx('sentence'); } }

const seen = (m: Mon): boolean => there(m) && m.x >= game.camX && m.x <= game.camX + VW;
/** How many 罪状 there are in the picture now; what 末日审判 deals of `n` of them to one with `own` of them, × his attack. */
export const allSins = (): number => { let n = 0; for (const m of W.ents) if (seen(m)) n += countSins(m); return n; };
export const doomMult = (R: Doom, n = allSins(), own = 0): number => (R.hit.mult ?? 1) + R.per * n + R.own * own;
/** The 解放 is pressed, its move has begun (logic/hero.ts). */
export function doomCall(h: Hero, k: SkillKey): void { const R = skillSpec(k)?.unleash?.doom; if (R) S.run = { R, k, cast: h.cast }; }
/** The blade is down: what there is against all of them is counted first, then it strikes. */
function comesDown(h: Hero, { R, k, cast }: NonNullable<typeof S.run>): void {
  const n = allSins(), on = W.ents.filter(seen).map((m) => ({ m, own: countSins(m) })), had: Mon[] = []; let held = false;
  if (game.choice) strikeSpots((s) => Math.abs(s.x - h.x) - s.w / 2 <= ENDINGS.choice.near, { heavy: true, cast, key: k });
  for (const { m, own } of on) if (statusOf(m) !== 'inv' && hitTarget(h, m, { ...R.hit, mult: doomMult(R, n, own), heavy: true, stop: held ? 0 : R.stop }, h.x, k, cast)) { held = true; had.push(m); burst(m.x, m.y, m.z + m.h * 0.6, 6, '#b8c6e6', 130, 0.35, 2); }
  S.doomed = { at: game.atime, x: h.x, y: h.y, face: h.face, n, on: had }; shake(9); sfx('doom');
}
/** Each step (game time), whatever he is at (logic/hero.ts). */
export function sentenceTick(h: Hero): void {
  arrive(); if (h.dead) { S.run = null; S.rests = []; return; }
  if (S.rests.length) { const l = S.rests.filter((q) => game.atime >= q.at - 1e-9); S.rests = S.rests.filter((q) => !l.includes(q)); for (const q of l) restHits(h, q); }
  const q = S.run; if (q) { if (h.cast !== q.cast || h.state !== 'move') S.run = null; else if (h.mt >= q.R.t) { S.run = null; comesDown(h, q); } }
}
