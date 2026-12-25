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
import { isAttack } from './pace';
import { CIRCLE_COL, circles, type CircleKind } from './rune';
import { graveBlast, possessAll, resetTomb, takeCircles, tombOn, tombStack } from './runeSets';
import { resetSleepless, sleeplessPossess } from './runeEpics';
import { branchTally, recordSetFx } from './stats';
import { burst } from './fx';
import { lordPossess } from './commander';
import { boonCircleBack } from './boonBranch';
import { heatLocks } from './heat';
import { machinesUp } from './machines';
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

/**
 * The buffs on now, one a kind (守墓人 5 件, BACKLOG 136: several kinds at once; without it a new one replaces them all),
 * the newest last, each with its seconds left; `cast`: the hero move that has already taken its circle.
 */
const P = { on: [] as { b: PossessBuff; left: number }[], cast: -1 };
/** The look of the last take (render/rune.ts): when (game time), the circles' places and kinds (the newest last). */
const took = { at: -Infinity, all: [] as { x: number; y: number; kind: CircleKind }[] };

/** A new run, the 修炼场's 一键复位, a branch change, walking away from 莫甘 in the 训练场: no buff. */
export function resetPossess(): void { Object.assign(P, { on: [], cast: -1 }); took.at = -Infinity; took.all = []; resetTomb(); resetSleepless(); }

const lives = (): { b: PossessBuff; left: number }[] => P.on.filter((o) => o.left > 0);
/** Every buff on (守墓人 5 件: one a kind), the newest last, with seconds left. */
export const possessBuffs = (): (PossessBuff & { left: number })[] => lives().map((o) => ({ ...o.b, left: o.left }));
/** The newest buff for state(), the HUD and the stats: what it gives and seconds left (null when off). */
export const possessBuff = (): (PossessBuff & { left: number }) | null => possessBuffs().pop() ?? null;
/** 冰: the share of damage the hero takes that it takes off (damage.monTerms). */
export const possessTaken = (): number => lives().reduce((a, o) => a + o.b.taken, 0);
/** 炎: attack speed added (pace.heroSpeeds). */
export const possessAspd = (): number => lives().reduce((a, o) => a + o.b.aspd, 0);
/** The last take, for its look: seconds since, where the (newest) circle was and its kind, and every circle it took. */
export const tookNow = (): { age: number; x: number; y: number; kind: CircleKind; all: { x: number; y: number; kind: CircleKind }[] } => {
  const c = took.all[took.all.length - 1] ?? { x: 0, y: 0, kind: 'ice' as CircleKind };
  return { age: game.atime - took.at, ...c, all: took.all };
};

/** Whether skill `k` can be cast now: a skill that takes a circle in needs one on the ground (SPEC M3.6 8.), a 重火器 must not be locked by 过热 (BACKLOG 207), 齐射 and 超载 need a machine out (BACKLOG 208, 215); every other skill can. */
export const castable = (k: SkillKey): boolean => (!skillSpec(k)?.absorb || circles.length > 0) && !heatLocks(k) && (!(skillSpec(k)?.rally || skillSpec(k)?.overload) || machinesUp().length > 0);

/** 枪手: skill `k` waits for something other than MP (过热, or no machine out): its key is stone grey, not the red of MP short (BACKLOG 227). */
export const stalled = (k: SkillKey): boolean => !castable(k) && !skillSpec(k)?.absorb;

/** Whether hero move `key` is a sword skill (docs/CLASS.md 技能分两类): the attack chain, or a skill whose `cat` is `sword`. */
export function isSwordMove(key: string | null | undefined): boolean {
  if (!key) return false;
  if (isSkillKey(key)) return skillSpec(key)?.cat === 'sword';
  return isAttack(key);
}

/**
 * Per step of the hero's move `t` s in (logic/hero.ts moveStep): at `absorb.t` the last circle comes onto the hero.
 * 守墓人 (BACKLOG 136): 2 件 each circle taken goes off first; 5 件 every circle is taken and each kind's buff is on at once
 * (统领 carries them all); 剑冢 3 件 no buff at all, a stack for the next sword skill a circle (统领 carries none).
 */
export function possessMove(h: Hero, t: number): void {
  const k = h.mkey as SkillKey | null, s = k ? skillSpec(k) : undefined, a = s?.absorb; if (!a || P.cast === h.cast || t < a.t) return;
  P.cast = h.cast;
  if (!circles.length) return; // it ran out in the meantime: nothing to take
  sleeplessPossess(); // 不眠: each knight's small 镇魂斩, every circle blown once more (BACKLOG 136)
  const cs = takeCircles();
  boonCircleBack(cs); // 回阵 (BACKLOG 154): each comes back at the hero's feet
  if (possessAll()) recordSetFx('gravekeeper', 5); // every circle at once (BACKLOG 140: stats().gear)
  for (const c of cs) { branchTally.possess[c.kind]++; graveBlast(c); }
  took.at = game.atime; took.all = cs.map((c) => ({ x: c.x, y: c.y, kind: c.kind }));
  burst(h.x, h.y, 20, 10, tombOn() ? '#bcd7ff' : CIRCLE_COL[cs[cs.length - 1].kind], 60, 0.5, 2); sfx('skill'); // 剑冢 3 件: no buff, so not the circle's colour (playtest 136)
  if (tombStack(cs.length)) return; // 剑冢 3 件: no buff, stacks instead
  if (!possessAll()) P.on = [];
  for (const c of cs) {
    const b = possessOf(s, c.kind); if (!b) continue;
    P.on = P.on.filter((o) => o.b.kind !== b.kind && o.left > 0); P.on.push({ b, left: b.time }); // the same kind counts once
  }
  lordPossess(possessBuffs().map((b) => b.kind)); // 统领降临 (BACKLOG 115): he takes the same kinds
}

const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);
/** Each frame: the buffs run down (counted in `possessT` while any is on); 瘟 sends up a few poison-green bubbles around the hero (docs/ART.md 降灵). */
export function possessTick(h: Hero, dt: number): void {
  const on = lives(); if (!on.length) { P.on = []; return; }
  branchTally.possessT += Math.min(dt, Math.max(...on.map((o) => o.left)));
  for (const o of on) o.left -= dt;
  if (h.dead) return;
  for (const { b } of lives()) {
    if (b.kind === 'plague' && fxRandom() < 8 * dt) W.parts.push({ t: 'ember', x: h.x + rnd(-14, 14), y: h.y + rnd(-3, 3), z: rnd(6, 34), vx: rnd(-4, 4), vz: rnd(6, 14), life: 1.5, max: 1.5, size: 3, col: CIRCLE_COL.plague });
    // 冰: cold mist curls off the sword; 炎: a swing trails sparks
    if (b.kind === 'ice' && fxRandom() < 6 * dt) W.parts.push({ t: 'ember', x: h.x + h.face * rnd(6, 28), y: h.y, z: rnd(16, 30), vx: rnd(-6, 6), vz: rnd(-10, 6), life: 0.7, max: 0.7, size: fxRandom() < 0.3 ? 2 : 1, col: fxRandom() < 0.5 ? '#dfeaff' : '#bcd7ff' }); // frost glints off the blade
    if (b.kind === 'fire' && isSwordMove(h.mkey) && fxRandom() < 30 * dt) W.parts.push({ t: 'ember', x: h.x + h.face * rnd(8, 30), y: h.y, z: rnd(14, 34), vx: -h.face * rnd(10, 40), vz: rnd(10, 40), life: 0.35, max: 0.35, size: 1, col: CIRCLE_COL.fire });
  }
}

/**
 * A hit from hero move `key` landed on `t` (combat.hitTarget): with a buff on and a sword skill, 冰 adds slow layers,
 * 炎 burns, 瘟 poisons (its MP is possessMp). Damage-over-time ticks never come here, so they set nothing off.
 */
export function possessHit(t: Mon, key: string): void {
  if (!W.hero || !isSwordMove(key)) return;
  for (const { b } of lives()) {
    for (let i = 0; i < b.slow; i++) afflict(t, 'slow', key);
    if (b.burn) afflict(t, 'burn', key);
    if (b.poison) afflict(t, 'poison', key);
  }
}
/** 瘟: a sword-skill hit from hero move `key` gives MP back (combat.hitTarget, before the kill check: the killing hit counts too). */
export function possessMp(key: string): void {
  const mp = lives().reduce((a, o) => a + o.b.mp, 0), h = W.hero; if (!h || mp <= 0 || !isSwordMove(key)) return;
  h.mp = Math.min(h.maxMp, h.mp + mp);
}
