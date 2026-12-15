// 降灵 (BACKLOG 91, SPEC M3.6 8.): 灵阵师's signature skill. It takes in the circle laid last that is still on the
// ground (logic/rune.ts takeLast): the circle goes, its ghost comes onto the hero for a while, and the buff follows the
// circle's kind — 冰: less damage taken, each sword-skill hit adds a slow layer; 炎: attack speed up, each sword-skill hit
// burns; 瘟: each sword-skill hit poisons and gives MP back. One buff at a time: a new one replaces the old. With no
// circle on the ground it cannot be cast at all (no MP, no cooldown, not a cast). 信仰 lengthens it and makes it stronger
// (docs/GROWTH.md). It is a buff, not a passive: every sword skill takes it, another branch's too (SPEC M3.6 6.).
// "Sword skills" are the attack chain and the skills whose `cat` is `sword` (data/skills.json, docs/CLASS.md).
// Every number comes from data/skills.json `absorb`.
import { fxRandom } from './rng';
import { game, W, sfx } from './state';
import { afflict } from './afflict';
import { faithPower, faithTime } from './damage';
import { heroStats } from './heroStats';
import { isSkillKey, skillSpec } from './branch';
import { takeLast, CIRCLE_COL, circles, type CircleKind } from './rune';
import { branchTally } from './stats';
import { burst } from './fx';
import { lordPossess } from './commander';
import type { SkillKey, SkillSpec } from './data';
import type { Hero, Mon } from './types';

/** What one 降灵 buff gives at 信仰 `fai` (the fight, the HUD and the skill info read it). */
export interface PossessBuff {
  kind: CircleKind; time: number;
  /** 冰: share of damage taken off; slow layers per sword hit. */
  taken: number; slow: number;
  /** 炎: attack speed added; a burn per sword hit. */
  aspd: number; burn: boolean;
  /** 瘟: a poison per sword hit; MP back per sword hit. */
  poison: boolean; mp: number;
}

/** Skill data `s`'s 降灵 buff for circle kind `kind` at 信仰 `fai`: time × faithTime; less damage taken and attack speed × faithPower. */
export function possessOf(s: Pick<SkillSpec, 'absorb'> | undefined, kind: CircleKind, fai = heroStats().fai): PossessBuff | null {
  const a = s?.absorb; if (!a) return null;
  const p = faithPower(fai), none = { taken: 0, slow: 0, aspd: 0, burn: false, poison: false, mp: 0 };
  const own = kind === 'ice' ? { taken: a.ice.taken * p, slow: a.ice.slowOnHit }
    : kind === 'fire' ? { aspd: a.fire.aspd * p, burn: a.fire.burnOnHit }
    : { poison: a.plague.poisonOnHit, mp: a.plague.mpOnHit };
  return { ...none, ...own, kind, time: faithTime(a.time, fai) };
}

/** The buff on now and its seconds left; `cast`: the hero move that has already taken its circle. */
const P = { on: null as PossessBuff | null, left: 0, cast: -1 };
/** The look of the last take (render/rune.ts): when (game time), the circle's place and kind. */
const took = { at: -Infinity, x: 0, y: 0, kind: 'ice' as CircleKind };

/** A new run, the 修炼场's 一键复位, a branch change, walking away from 莫甘 in the 训练场: no buff. */
export function resetPossess(): void { Object.assign(P, { on: null, left: 0, cast: -1 }); took.at = -Infinity; }

const live = (): PossessBuff | null => (P.left > 0 ? P.on : null);
/** The buff for state(), the HUD and the stats: what it gives and seconds left (null when off). */
export const possessBuff = (): (PossessBuff & { left: number }) | null => { const b = live(); return b ? { ...b, left: P.left } : null; };
/** 冰: the share of damage the hero takes that it takes off (damage.monTerms). */
export const possessTaken = (): number => live()?.taken ?? 0;
/** 炎: attack speed added (pace.heroSpeeds). */
export const possessAspd = (): number => live()?.aspd ?? 0;
/** The last take, for its look: seconds since, where the circle was and its kind. */
export const tookNow = (): { age: number; x: number; y: number; kind: CircleKind } => ({ age: game.atime - took.at, x: took.x, y: took.y, kind: took.kind });

/** Whether skill `k` can be cast now: a skill that takes a circle in needs one on the ground (SPEC M3.6 8.); every other skill can. */
export const castable = (k: SkillKey): boolean => !skillSpec(k)?.absorb || circles.length > 0;

/** Whether hero move `key` is a sword skill (docs/CLASS.md 技能分两类): the attack chain, or a skill whose `cat` is `sword`. */
export function isSwordMove(key: string | null | undefined): boolean {
  if (!key) return false;
  if (isSkillKey(key)) return skillSpec(key)?.cat === 'sword';
  return Object.hasOwn(W.D.moves, key) && key !== 'back' && key !== 'roll';
}

/** Per step of the hero's move `t` s in (logic/hero.ts moveStep): at `absorb.t` the last circle comes onto the hero. */
export function possessMove(h: Hero, t: number): void {
  const k = h.mkey as SkillKey | null, s = k ? skillSpec(k) : undefined, a = s?.absorb; if (!a || P.cast === h.cast || t < a.t) return;
  P.cast = h.cast;
  const c = takeLast(); if (!c) return; // it ran out in the meantime: nothing to take
  const b = possessOf(s, c.kind); if (!b) return;
  P.on = b; P.left = b.time; branchTally.possess[c.kind]++; lordPossess(c.kind); // 统领降临 (BACKLOG 115): he takes the same kind
  Object.assign(took, { at: game.atime, x: c.x, y: c.y, kind: c.kind });
  burst(h.x, h.y, 20, 10, CIRCLE_COL[c.kind], 60, 0.5, 2); sfx('skill');
}

const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);
/** Each frame: the buff runs down (counted in `possessT`); 瘟 sends up a few poison-green bubbles around the hero (docs/ART.md 降灵). */
export function possessTick(h: Hero, dt: number): void {
  const b = live(); if (!b) return;
  branchTally.possessT += Math.min(dt, P.left); P.left -= dt;
  if (P.left <= 0) { P.on = null; P.left = 0; return; }
  if (h.dead) return;
  if (b.kind === 'plague' && fxRandom() < 8 * dt) W.parts.push({ t: 'ember', x: h.x + rnd(-14, 14), y: h.y + rnd(-3, 3), z: rnd(6, 34), vx: rnd(-4, 4), vz: rnd(6, 14), life: 1.5, max: 1.5, size: 3, col: CIRCLE_COL.plague });
  // 冰: cold mist curls off the sword; 炎: a swing trails sparks
  if (b.kind === 'ice' && fxRandom() < 6 * dt) W.parts.push({ t: 'ember', x: h.x + h.face * rnd(6, 28), y: h.y, z: rnd(16, 30), vx: rnd(-6, 6), vz: rnd(-10, 6), life: 0.7, max: 0.7, size: fxRandom() < 0.3 ? 2 : 1, col: fxRandom() < 0.5 ? '#dfeaff' : '#bcd7ff' }); // frost glints off the blade
  if (b.kind === 'fire' && isSwordMove(h.mkey) && fxRandom() < 30 * dt) W.parts.push({ t: 'ember', x: h.x + h.face * rnd(8, 30), y: h.y, z: rnd(14, 34), vx: -h.face * rnd(10, 40), vz: rnd(10, 40), life: 0.35, max: 0.35, size: 1, col: CIRCLE_COL.fire });
}

/**
 * A hit from hero move `key` landed on `t` (combat.hitTarget): with a buff on and a sword skill, 冰 adds slow layers,
 * 炎 burns, 瘟 poisons (its MP is possessMp). Damage-over-time ticks never come here, so they set nothing off.
 */
export function possessHit(t: Mon, key: string): void {
  const b = live(), h = W.hero; if (!b || !h || !isSwordMove(key)) return;
  for (let i = 0; i < b.slow; i++) afflict(t, 'slow', key);
  if (b.burn) afflict(t, 'burn', key);
  if (b.poison) afflict(t, 'poison', key);
}
/** 瘟: a sword-skill hit from hero move `key` gives MP back (combat.hitTarget, before the kill check: the killing hit counts too). */
export function possessMp(key: string): void {
  const b = live(), h = W.hero; if (!b || !h || b.mp <= 0 || !isSwordMove(key)) return;
  h.mp = Math.min(h.maxMp, h.mp + b.mp);
}
