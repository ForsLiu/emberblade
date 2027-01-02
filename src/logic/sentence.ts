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
import { heroFoe, hitTarget } from './combat';
import { strikeSpots } from './choice';
import { ENDINGS } from './endings';
import { bigOf, rangeK } from './pace';
import { spawnWaveP } from './projectiles';
import { countSins, feedNight, sinOn, SINS, type Sin } from './sins';
import { statusOf } from './status';
import { inEllipse } from './zones';
import type { HitSpec, SkillKey, SkillSpec } from './data';
import type { Attacker, Hero, Mon } from './types';

export type SentenceSpec = NonNullable<NonNullable<SkillSpec['awaken']>['sentence']>;
export type Doom = NonNullable<NonNullable<SkillSpec['unleash']>['doom']>;
/** One 罪状 on its way from one to another, for the drawing: when, where from, to whom. */
export interface Handed { x: number; y: number; m: Mon; s: Sin; at: number }
/** 末日审判 come down: when (game time), where, of how many 罪状, who was under it. */
export interface Doomed { at: number; x: number; y: number; n: number; on: readonly Mon[] }
/** s one handed on is seen. */
export const HANDING = 0.3;
const S = { handed: [] as Handed[], /** when each last handed on */ last: new WeakMap<Mon, number>(), run: null as { R: Doom; k: SkillKey; cast: number } | null, doomed: null as Doomed | null };
/** A new run, another room, another branch: nothing on its way. */
export function resetSentence(): void { Object.assign(S, { handed: [], last: new WeakMap(), run: null, doomed: null }); }

/** The state's data while it is on, else null. */
export const sentenceSpec = (): SentenceSpec | null => { const a = awakeNow(); return a ? skillSpec(a.key)?.awaken?.sentence ?? null : null; };
/** Skill `k`'s cooldown is multiplied by this now (sets.ts skillCd). */
export const sentenceCd = (k: string): number => sentenceSpec()?.cd[k] ?? 1;
/** What must be in the box for 化身 (logic/night.ts); null: it must be full. */
export const leastBox = (): number | null => sentenceSpec()?.least ?? null;
export const handedNow = (): readonly Handed[] => S.handed;
export const doomedNow = (): Doomed | null => S.doomed;

const there = (m: Mon): boolean => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind);
const near = (at: { x: number; y: number }, m: Mon, r: number, yScale: number): boolean => inEllipse({ x: at.x, y: at.y, rx: r, ry: r * yScale }, at.x + Math.sign(m.x - at.x) * Math.max(0, Math.abs(m.x - at.x) - m.w / 2), m.y);
/** `s` is on `m` only as another handed it on. */
const second = (m: Mon, s: Sin): boolean => !!(m.fx?.[s] ?? (s === 'bind' || s === 'fear' ? m.noted?.[s] : undefined))?.handed;
/** `s` written down against `m` at second hand, for as long as if he had laid it there himself. */
function write(m: Mon, s: Sin): void { afflict(m, s, KEY); const f = m.fx?.[s], q = s === 'bind' || s === 'fear' ? m.noted?.[s] : undefined; if (f) f.handed = true; if (q) q.handed = true; }
const KEY = 'sentence';

/** A blow of 惩戒 by move `key` has landed on `m`, `brings`: 虚弱 with it (combat.hitTarget, felled by it or not): what is his own goes to all about him. */
export function passSins(m: Mon, key: string, brings: boolean): void {
  const C = sentenceSpec(); if (!C || !takesPassives(key) || game.atime - (S.last.get(m) ?? -Infinity) < C.gap - 1e-9) return;
  const own = SINS.filter((s) => (brings && s === 'feeble') || (sinOn(m, s) && !second(m, s))); if (!own.length) return; let n = 0; const r = C.r * rangeK(KEY);
  for (const o of W.ents) if (o !== m && there(o) && statusOf(o) !== 'inv' && near(m, o, r, C.yScale)) for (const s of own) if (!sinOn(o, s)) { write(o, s); if (!sinOn(o, s)) continue; n++; S.handed.push({ x: m.x, y: m.y - m.z - m.h, m: o, s, at: game.atime }); }
  if (!n) return; S.last.set(m, game.atime); feedNight(C.secs * n); recordReact(key); sfx('sinPass');
}
/** Any blow of his, move `key`, has landed on `m` and left its own on him: nothing against him still, and it is 虚弱. */
export function firstSin(m: Mon, key: string): void { if (sentenceSpec() && !skillSpec(key)?.awaken && there(m) && !countSins(m) && afflict(m, 'feeble', KEY)) recordReact('first'); }
/** A 完美举盾: whoever struck has three against him there and then. */
export function sentenceGuard(by: Attacker): void { const C = sentenceSpec(), m = by as Mon; if (!C || !W.ents.includes(m) || !there(m)) return; for (const s of C.guard) afflict(m, s, KEY); sfx('sinPass'); recordReact('guard'); }

/** 破甲斩's cut is made: a wave goes out of it. 处刑's: whoever near has something against him and was not under it has a share of it. */
export function sentenceBlow(h: Hero, struck: HitSpec): void {
  const C = sentenceSpec(); if (!C) return;
  if (h.mkey === 'sunder') { spawnWaveP(h, C.wave, undefined, 'sunder'); return; }
  if (h.mkey !== 'verdict') return; const big = bigOf(h), at = { x: h.x + h.face * C.rest.at * big, y: h.y }, r = C.rest.r * big; dbgPush(at.x - r, at.x + r, at.y, r * C.yScale, 0, 90, 0, 0.25);
  for (const m of [...W.ents]) {
    if (!there(m) || (heroFoe.cast === h.cast && heroFoe.all.has(m)) || statusOf(m) === 'inv' || !near(at, m, r, C.yScale)) continue; const n = countSins(m); if (!n) continue;
    hitTarget(h, m, { mult: ((struck.mult ?? 1) + (struck.sin ?? 0) * n) * C.rest.k, knock: 20, stun: 0.3, stop: 0 }, at.x, 'verdict', h.cast);
  }
}
/** The hero used skill `k` (logic/hero.ts): it takes part. */
export function sentenceReact(k: string): void { if (sentenceSpec() && !skillSpec(k)?.awaken) recordReact(k); }
/** The state has just been opened. */
export function sentenceOpen(): void { if (sentenceSpec()) { S.last = new WeakMap(); sfx('sentence'); } }

/** How many 罪状 there are in the room now; what 末日审判 deals on `n` of them, × his attack. */
export const allSins = (): number => { let n = 0; for (const m of W.ents) if (there(m)) n += countSins(m); return n; };
export const doomMult = (R: Doom, n = allSins()): number => (R.hit.mult ?? 1) + R.per * n;
/** The 解放 is pressed, its move has begun (logic/hero.ts). */
export function doomCall(h: Hero, k: SkillKey): void { const R = skillSpec(k)?.unleash?.doom; if (R) S.run = { R, k, cast: h.cast }; }
/** The blade is down: what there is against all of them is counted first, then it strikes. */
function comesDown(h: Hero, { R, k, cast }: NonNullable<typeof S.run>): void {
  const n = allSins(), mult = doomMult(R, n), on = W.ents.filter((m) => there(m) && statusOf(m) !== 'inv' && m.x >= game.camX && m.x <= game.camX + VW); let held = false; S.doomed = { at: game.atime, x: h.x, y: h.y, n, on };
  if (game.choice) strikeSpots((s) => Math.abs(s.x - h.x) - s.w / 2 <= ENDINGS.choice.near, { heavy: true, cast, key: k });
  for (const m of on) if (hitTarget(h, m, { ...R.hit, mult, heavy: true, stop: held ? 0 : R.stop }, h.x, k, cast)) { held = true; burst(m.x, m.y, m.z + m.h * 0.6, 6, '#b8c6e6', 130, 0.35, 2); }
  shake(9); sfx('doom');
}
/** Each step (game time), whatever he is at (logic/hero.ts). */
export function sentenceTick(h: Hero): void {
  if (S.handed.length) S.handed = S.handed.filter((q) => game.atime - q.at < HANDING); if (h.dead) { S.run = null; return; }
  const q = S.run; if (q) { if (h.cast !== q.cast || h.state !== 'move') S.run = null; else if (h.mt >= q.R.t) { S.run = null; comesDown(h, q); } }
}
