// 惩戒骑士's own gear (BACKLOG 339, SPEC M11 三派专属, docs/CLASS.md 惩戒骑士 专属装备):
// - 铁律 (审讯锁链): 2 件 its cooldown (logic/sets.ts skillCd); 3 件 each 罪状 is worth more (logic/sins.ts sinsUp); 5 件 处刑 that fells somebody fills the 罪匣 by half, once however many it fells (sinFells), and where the
//   blade comes down the floor splits on ahead: whoever the split runs under and the sword did not have takes a share of the 处刑 by his own 罪状. A blow of 处刑's, but no 惩戒, no 重击; whom it fells gives the box nothing.
// - 判词: 2 件 灼罪 burns harder, whoever's hand lit it (logic/afflict.ts tickDmg); 3 件 化身 brings a second, wider ring, and 虚弱 and 恐惧 on whom it strikes.
// - 判罪: a moment after each blow of the 普攻, the 夜罚者's too, one more for every 罪状 the one struck has against him by then, all in one number. It moves nobody.
// - 空匣子: 化身 with the box half full (logic/night.ts nightReady, by logic/sentence.ts leastBox); as he changes back it bursts about him.
// 判罪, 空匣子 and 判词's ring are 跟出来的伤害 (logic/extraHit.ts): no 惩戒, nothing drawn into the box, none of them sets another off. Numbers: data/sets.json, data/epics.json. The drawing: render/judgeGear.ts.
import { game, sfx, W } from './state';
import { afflict } from './afflict';
import { hitTarget } from './combat';
import { dbgPush, shake } from './fx';
import { extraHit } from './extraHit';
import { crackEnd } from './maul';
import { bigOf, isAttack } from './pace';
import { strike, there, type Burst } from './paladinGear';
import { restMult } from './sentence';
import { epicName, setBonus } from './sets';
import { countSins } from './sins';
import { recordSetFx } from './stats';
import { statusOf } from './status';
import type { Cleft, Condemn, EmptyBox, HitSpec, SealStamp } from './data';
import type { Hero, Mon } from './types';

const law = (): { sinUp?: number; fill?: number; cleft?: Cleft } => setBonus('ironLaw'), seal = (): { burnK?: number; stamp?: SealStamp } => setBonus('waxSeal');
const condemn = (): Condemn | null => (epicName('condemn') ? (W.D.epics.condemn as Condemn) : null), box = (): EmptyBox | null => (epicName('emptyBox') ? (W.D.epics.emptyBox as EmptyBox) : null);

/** What each 罪状 is worth, `up` without 铁律. */
export const sinWorth = (up: number): number => law().sinUp ?? up;
/** 铁律 3 件, 判词 2 件 at work (the drawing). */
export const ironClad = (): boolean => law().sinUp !== undefined;
/** A tick of 灼罪 × this. */
export const emberK = (): number => seal().burnK ?? 1;
/** What must be in the box for 化身 with 空匣子 in hand; null: another 剑盾. */
export const boxLeast = (): number | null => box()?.least ?? null;
/** How many times as fast the 夜罚者's box runs out with it. */
export const boxLeak = (): number => box()?.leak ?? 1;

/** The floor split open: from where, which way, how far it will run and has, when; whom it is not to strike (again). */
export interface Split { x: number; y: number; face: number; len: number; ran: number; at: number; deep: number; top: number; speed: number; cast: number; k: number; struck: HitSpec; own: HitSpec; had: Set<Mon> }
/** 判罪's number on its way to `m`, of `n` 罪状 (the locks jolt one by one: `at` is when the blow itself landed). */
export interface Echo { m: Mon; n: number; at: number; due: number; cast: number; done: boolean }
const S = { splits: [] as Split[], /** whom the 处刑 under way has struck */ had: { cast: -1, on: new Set<Mon>() }, /** the 处刑 that has filled the box */ filled: -1, echoes: [] as Echo[], stamps: [] as Burst[], bursts: [] as Burst[] };
/** How long each is seen, s: the split after it has run out, the jolts, the seal on the floor, the iron flying. */
export const SPLIT_SEEN = 0.7, JOLT_SEEN = 0.35, STAMP_SEEN = 0.7, BURST_SEEN = 0.55;
/** A new run, another room, another branch: nothing on its way. */
export function resetJudgeGear(): void { Object.assign(S, { splits: [], had: { cast: -1, on: new Set() }, filled: -1, echoes: [], stamps: [], bursts: [] }); }
export const splitsNow = (): readonly Split[] => S.splits;
export const stampsNow = (): readonly Burst[] => S.stamps;
export const burstsNow = (): readonly Burst[] => S.bursts;
/** The last of 判罪's on `m`; null: none to be seen. */
export const echoOn = (m: Mon): Echo | null => { for (let i = S.echoes.length - 1; i >= 0; i--) if (S.echoes[i].m === m) return S.echoes[i]; return null; };
/** s since the box last burst (the window on its shield, render/epicShields.ts). */
export const burstAge = (): number => game.atime - (S.bursts.at(-1)?.at ?? -Infinity);

/** A blow of his own, move `key`, has landed on `m` and left its own on him (logic/combat.ts). */
export function judgeStrikes(m: Mon, key: string, cast: number): void {
  if (key === 'verdict') { if (S.had.cast !== cast) S.had = { cast, on: new Set() }; S.had.on.add(m); return; }
  const E = condemn(); if (!E || !isAttack(key) || !there(m)) return; const n = countSins(m); if (n) S.echoes.push({ m, n, at: game.atime, due: game.atime + E.after, cast, done: false });
}

/** … as the skill info says it. */
export const fellsShown = (own: number): number => law().fill ?? own;
/** What goes into the box for somebody felled by the 处刑 `cast`, `own` without 铁律: with it so much, once. */
export function fellsFill(own: number, cast: number): number { const v = law().fill; if (v === undefined) return own; if (S.filled === cast) return 0; S.filled = cast; recordSetFx('ironLaw', 5); return v; }
/** 处刑 is down (logic/hero.ts), `struck` as it was: the floor splits on from there, as far as the wall or the shut door. */
export function cleftOpens(h: Hero, struck: HitSpec): void {
  const C = law().cleft; if (!C || h.mkey !== 'verdict') return; const big = bigOf(h), len = crackEnd(h, C.from + C.len * big) - C.from; if (len <= 0) return;
  S.splits.push({ x: h.x + h.face * C.from, y: h.y, face: h.face, len, ran: 0, at: game.atime, deep: C.deep * big, top: C.top * big, speed: C.speed, cast: h.cast, k: C.k, struck, own: C.hit, had: new Set(S.had.cast === h.cast ? S.had.on : []) }); sfx('crackRun');
  const a = h.x + h.face * C.from, b = a + h.face * len; dbgPush(Math.min(a, b), Math.max(a, b), h.y, C.deep * big, 0, C.top * big, 0, 0.3);
}
function splitRuns(h: Hero, q: Split): void {
  if (q.ran >= q.len) return; q.ran = Math.min(q.len, (game.atime - q.at) * q.speed); const a = Math.min(q.x, q.x + q.face * q.ran), b = Math.max(q.x, q.x + q.face * q.ran);
  for (const m of [...W.ents]) {
    if (!there(m) || q.had.has(m) || statusOf(m) === 'inv' || m.z >= q.top || m.x + m.w / 2 < a || m.x - m.w / 2 > b || Math.abs(m.y - q.y) > q.deep + (m.kind === 'boss' ? 8 : 0)) continue;
    q.had.add(m); hitTarget(h, m, { ...q.own, mult: restMult(q.struck, q.k, countSins(m)) }, q.x, 'verdict', q.cast);
  }
}

/** 化身 is done (logic/night.ts). */
export function sealFalls(h: Hero): void {
  const K = seal().stamp; if (!K) return; const on: Mon[] = []; S.stamps.push(strike(h, h.x, h.y, K, { ...K.hit, trails: true } as HitSpec, W.D.sets.waxSeal.name, on)); for (const m of on) if (!m.dead) for (const s of K.marks) afflict(m, s, 'avatar'); shake(4); sfx('sinShut');
}
/** He has changed back. */
export function boxBursts(h: Hero): void { const E = box(), name = epicName('emptyBox'); if (!E || !name) return; S.bursts.push(strike(h, h.x, h.y, E, { ...E.hit, trails: true } /* it goes off by itself: one who has stopped to speak has not been struck by him */ as HitSpec, name)); shake(5); sfx('openBox'); }

/** Each step (game time), whatever he is at (logic/hero.ts). */
export function judgeGearTick(h: Hero): void {
  const now = game.atime, E = condemn(), name = epicName('condemn');
  if (S.stamps.length) S.stamps = S.stamps.filter((q) => now - q.at < STAMP_SEEN); if (S.bursts.length) S.bursts = S.bursts.filter((q) => now - q.at < BURST_SEEN);
  if (S.splits.length) { if (!h.dead) for (const q of S.splits) splitRuns(h, q); S.splits = S.splits.filter((q) => now - q.at < q.len / q.speed + SPLIT_SEEN); }
  if (!S.echoes.length) return;
  for (const q of [...S.echoes]) if (!q.done && q.due <= now + 1e-9) { q.done = true; if (E && name && !h.dead && there(q.m)) extraHit(q.m, { mult: E.per * q.n, stop: 0, flash: E.flash, light: true }, h.x, name, q.cast); }
  S.echoes = S.echoes.filter((q) => now - q.at < JOLT_SEEN && !q.m.dead);
}
