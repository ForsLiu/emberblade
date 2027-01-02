// 行走圣坛 (BACKLOG 335, SPEC M11 三个觉醒, docs/CLASS.md 圣骑士的觉醒技): 圣骑士's 觉醒技 on the shared frame (logic/awake.ts). While it is on he prays by fighting: every `blows` blows of his that land (one that strikes ten is one)
// and every blow held off are a beat of 祈祷, a 完美举盾 two, each enemy a 光之冲锋 goes through one, each beat of 复苏 one. A beat: a stage of 圣能 more, and the 圣域 that goes with him lit, all of those laid down with it
// (logic/sanctum.ts). However many are due, one in `gap` s, the others wait their turn. 祈祷 pressed: all the stages at once; 审判之锤 needs no holding; 复苏 is done walking; where a 重锤 comes down the floor is lit too; a
// 圣光护盾 that bursts leaves a small 圣域. A blow he takes costs one stage. Pressed again: 黎明降临, one column of light on everybody in the picture, harder for each beat of this state, and he gets a good deal of his life back.
// What lights and what dawns brings no beat of its own. Numbers: data/skills.json `altar`.
import { game, sfx, W } from './state';
import { inert, VW } from './consts';
import { burst, shake } from './fx';
import { awakeNow, recordReact } from './awake';
import { healHero } from './blood';
import { skillSpec } from './branch';
import { hitTarget } from './combat';
import { strikeSpots } from './choice';
import { faithPower } from './damage';
import { ENDINGS } from './endings';
import { heroStats } from './heroStats';
import { holyBeat, holyFull } from './holy';
import { sanctumGlow, shardAt } from './sanctum';
import { statusOf } from './status';
import type { SkillKey, SkillSpec } from './data';
import type { Hero } from './types';

export type AltarSpec = NonNullable<NonNullable<SkillSpec['awaken']>['altar']>;
export type Dawn = NonNullable<NonNullable<SkillSpec['unleash']>['dawn']>;
/** 黎明降临 come down, for the drawing: when (game time), where, of how many beats. */
export interface Dawned { at: number; x: number; y: number; n: number }
const S = { /** blows towards the next beat */ blows: 0, /** the last blow counted: several struck by it are one */ last: '', /** beats still to come */ owed: 0, /** s till the next may */ wait: 0, run: null as { R: Dawn; k: SkillKey; cast: number; /** the beats of the state, kept though it ends before the light is down */ n: number } | null, dawned: null as Dawned | null, /** the last beat; the last 重锤 down in it (the drawing) */ beatAt: -Infinity, slam: null as { at: number; x: number; y: number; face: number } | null };
/** A new run, another room, another branch: nothing owed, nothing on its way. */
export function resetAltar(): void { Object.assign(S, { blows: 0, last: '', owed: 0, wait: 0, run: null, dawned: null, beatAt: -Infinity, slam: null }); }

/** The state's data while it is on, else null. */
export const altarSpec = (): AltarSpec | null => { const a = awakeNow(); return a ? skillSpec(a.key)?.awaken?.altar ?? null : null; };
/** Skill `k`'s cooldown is multiplied by this now (sets.ts skillCd). */
export const altarCd = (k: string): number => altarSpec()?.cd[k] ?? 1;
/** How many beats there have been in this state. */
export const altarBeats = (): number => (altarSpec() ? awakeNow()!.store : 0);
export const dawned = (): Dawned | null => S.dawned;
/** For the drawing: when there was last a beat, where a 重锤 last came down, how many beats 黎明降临 has or had. */
export const beatAt = (): number => S.beatAt;
export const altarSlammed = (): typeof S.slam => S.slam;
export const dawnBeats = (): number => (S.run ? S.run.n : S.dawned?.n ?? 0);

/** `n` beats are due; true: they come (the state is on). */
export function altarOwe(n: number, why?: string): boolean { if (!altarSpec()) return false; S.owed += n; if (why) recordReact(why); return true; }
/** A blow of his own, move `key`, number `cast`, has landed on somebody (combat.hitTarget). */
export function altarHit(key: string, cast: number): void {
  const C = altarSpec(); if (!C || key === 'sanctum' || skillSpec(key)?.awaken) return; if (key === 'lightRush') { altarOwe(1); return; }
  const id = `${key} ${cast} ${game.atime}`; if (id === S.last) return; S.last = id; if (++S.blows >= C.blows) { S.blows = 0; altarOwe(1, 'blows'); }
}
/** A beat, there and then. */
function beat(h: Hero): void { const a = awakeNow(), C = altarSpec(); if (!a || !C) return; a.store++; S.wait = C.gap; S.beatAt = game.atime; holyBeat(h); }
/** 祈祷 pressed: all the stages, and one beat. */
export function altarPray(): void { holyFull(); altarOwe(1); }
/** A 重锤 has come down: the floor is lit there and then, no beat of its own. */
export function altarSlam(h: Hero): void { if (!altarSpec()) return; S.slam = { at: game.atime, x: h.x, y: h.y, face: h.face }; sanctumGlow(h); }
/** A 圣光护盾 has burst about him. */
export function altarShard(h: Hero): void { const C = altarSpec(); if (C) shardAt(h, { ...C.foot, ...C.shard }); }
/** The hero used skill `k` (logic/hero.ts): it takes part. */
export function altarReact(k: string): void { if (altarSpec() && !skillSpec(k)?.awaken) recordReact(k); }

/** What 黎明降临 deals after `n` beats, × his attack; the share of his life it gives back. */
export const dawnMult = (R: Dawn, n = altarBeats()): number => (R.hit.mult ?? 1) + R.per * n;
export const dawnHeal = (R: Dawn): number => R.heal * faithPower(heroStats().fai);
/** The 解放 is pressed, its move has begun (logic/hero.ts). */
export function dawnCall(h: Hero, k: SkillKey): void { const R = skillSpec(k)?.unleash?.dawn; if (R) S.run = { R, k, cast: h.cast, n: altarBeats() }; }
/** The column is down. */
function comesDown(h: Hero, { R, k, cast, n }: NonNullable<typeof S.run>): void {
  const mult = dawnMult(R, n), on = W.ents.filter((m) => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind) && statusOf(m) !== 'inv' && m.x >= game.camX && m.x <= game.camX + VW); let held = false; S.dawned = { at: game.atime, x: h.x, y: h.y, n };
  if (game.choice) strikeSpots((s) => Math.abs(s.x - h.x) - s.w / 2 <= ENDINGS.choice.near /* from close by, as 影葬 */, { heavy: true, cast, key: k });
  for (const m of on) if (hitTarget(h, m, { ...R.hit, mult, heavy: true, stop: held ? 0 : R.stop }, h.x, k, cast)) { held = true; burst(m.x, m.y, m.z + m.h * 0.6, 8, '#fff6d8', 150, 0.4, 2); }
  healHero(h, h.maxHp * dawnHeal(R), false); shake(8); sfx('dawn');
}
/** Each step (game time), whatever he is at (logic/hero.ts). */
export function altarTick(h: Hero, dt: number): void {
  if (h.dead) { S.owed = 0; S.run = null; return; }
  const q = S.run; if (q) { if (altarSpec()) q.n = altarBeats(); if (h.cast !== q.cast || h.state !== 'move') S.run = null; else if (h.mt >= q.R.t) { S.run = null; comesDown(h, q); } }
  if (!altarSpec()) { S.owed = 0; S.blows = 0; S.last = ''; S.wait = 0; return; } S.wait = Math.max(0, S.wait - dt); if (S.owed > 0 && S.wait <= 1e-9) { S.owed--; beat(h); }
}
/** The state has just been opened. */
export function altarOpen(h: Hero): void { if (!altarSpec()) return; S.owed = 0; S.blows = 0; S.last = ''; S.wait = 0; W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: 10, vr: 240, life: 0.35, max: 0.35, col: '#f2b48a' }); sfx('altar'); }
