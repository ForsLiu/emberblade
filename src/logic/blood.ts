// 血刃 (BACKLOG 46, SPEC M3 5.): the core passives 血怒 (rage: more damage, attack and cast speed at low HP), 血祭 (skills that
// cost HP) and 饮血 (skill hits heal), plus the per-skill extras `lowHp` (裂骨斩) and `heal` (饮血突进). All numbers come
// from data/branches.json; a branch without a `core.rage` / `core.leech` simply gets none of this.
import { leftToPay } from './resonate';
import { crystalFree } from './crystal';
import { fxRandom } from './rng';
import { addNum, burst } from './fx';
import { game, W } from './state';
import { branchData, isSkillKey, skillSpec, takesPassives } from './branch';
import { branchTally } from './stats';
import { payCostAll } from './ways';
import { starLight, starNoLeech, starNow } from './bloodStar';
import { awakeTally } from './awake';
import { drinkerHeal, resetDrinker } from './drinker';
import type { MeleeHit } from './data';
import type { Hero, Mon } from './types';

const BLOOD = '#b3202a', WINE = '#6e1a2a';
/** Looks only (mist, drops): the fx stream, so they never change a seeded run. */
const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);

/** The rage tier the hero is in: 0 none, else 1 + the index of the lowest `below` its HP share is under. */
export function rageTier(h: Hero | null = W.hero): number {
  const r = branchData()?.core?.rage; if (!r || !h || h.dead) return 0;
  const f = h.hp / h.maxHp; let tier = 0, lo = Infinity;
  r.forEach((x, i) => { if (f < x.below && x.below < lo) { lo = x.below; tier = i + 1; } });
  return tier;
}
const rage = (h: Hero | null) => { const t = rageTier(h); return t ? branchData()!.core!.rage![t - 1] : null; };

/** 血怒's attack speed and cast speed bonus (BACKLOG 67: added to the gear's; logic/pace.ts reads it; cooldowns do not change). */
export const rageSpd = (h: Hero | null = W.hero): number => rage(h)?.spd ?? 0;

/** 血怒's "deal more" share (BACKLOG 62: added to the other "deal more" terms, not multiplied): data `dmg` − 1. */
export function rageUp(): number { const r = rage(W.hero); return r ? r.dmg - 1 : 0; }

/** A `lowHp` skill's own multiplier from move `key` (裂骨斩: 1 + lowHp × share of HP lost); it is part of the skill multiplier. */
export function lowHpMult(key: string | null | undefined): number {
  return lowHpOf(key ? skillSpec(key) : undefined);
}
/** The `lowHp` multiplier of skill data `s` at the hero's HP now; the hits (lowHpMult) and the skill info (BACKLOG 77) read it. */
export function lowHpOf(s: { lowHp?: number } | undefined, h: Hero | null = W.hero): number {
  return s?.lowHp && h ? 1 + s.lowHp * Math.max(0, 1 - h.hp / h.maxHp) : 1;
}

/**
 * Heals the hero by `v` (never past max HP); counts it and pops a number when it is at least 1 (饮血, 夺血's mouthfuls).
 * `hit`: HP a hit brought back (every caller but 狼牙's sip; potions and a level up never come here): 饮血者 counts it.
 */
export function healHero(h: Hero, v: number, hit = true): void {
  if (hit && v > 0) drinkerHeal(h); // 饮血者 (BACKLOG 135): every third one bursts
  const got = Math.min(v, h.maxHp - h.hp); if (got <= 0) return;
  h.hp += got; branchTally.healed += got;
  if (got >= 1) addNum(h, '+' + Math.round(got), 'heal');
}

/**
 * The share of max HP skill `k` takes now: its `hp`; in 血星 (BACKLOG 114) a mana cost is paid in HP instead, `mpToHp`
 * of max HP per point. The key, the skill info, the bots and the payment all read it.
 */
export function hpShare(k: string): number {
  const s = skillSpec(k); return s ? starShare(s, starNow()) : 0;
}
/** The share of max HP skill data `s` takes with 血星's data `st` on (null: off); hpShare and the skill info's 血光 range both read it. */
export const starShare = (s: { mp: number; hp?: number }, st: { mpToHp: number } | null | undefined): number => (st && s.mp > 0 ? s.mp * st.mpToHp : s.hp ?? 0);
/** HP skill `k` takes now at the hero's current max HP (0 for none); the key, the info and the payment all read it (BACKLOG 76). */
export function hpCost(h: Hero, k: string): number {
  const f = hpShare(k); return f ? Math.round(h.maxHp * f) : 0;
}
/** Mana skill `k` takes now: its `mp`, none in 血星 (paid in HP instead, BACKLOG 114). */
export function mpCost(k: string): number {
  const s = skillSpec(k); return !s ? 0 : (starNow() && s.mp > 0) || crystalFree(k) ? 0 : leftToPay(k, s.mp); // 水晶 full (BACKLOG 247); 共鸣核心: what the 精灵 hold pays first (BACKLOG 263)
}
/** HP skill data `s` takes at the hero's current max HP (hpCost for a key of the current branch; the skill info for any branch). */
export const hpCostOf = (s: { hp?: number } | undefined, h: Hero): number => (s?.hp ? Math.round(h.maxHp * s.hp) : 0);
/**
 * 血祭: a skill with `hp` takes that share of max HP, never below 1; at 1 HP it is free. In 血星 it drops a 血光 (BACKLOG
 * 114). Returns the whole payment (with what 鲜血链接 moved).
 */
export function payHp(h: Hero, k: string): number {
  const cost = hpCost(h, k); if (!cost || h.hp <= 1) return 0;
  const r = payCostAll(h, cost); branchTally.hpSpent += r.paid; flare.until = game.atime + 0.3; // 代价 (BACKLOG 68): a "-N" over the head
  starLight(h, k, r.all);
  // the bandage runes flare and a few blood-red drops float up (docs/ART.md 血祭)
  for (let i = 0; i < 6; i++) W.parts.push({ t: 'ember', x: h.x + rnd(-6, 6), y: h.y, z: rnd(14, 30), vx: rnd(-10, 10), vz: rnd(30, 60), life: 0.6, max: 0.6, size: 2, col: BLOOD });
  return r.all;
}

/** Until when (game time) the bandage runes flare after 血祭 paid HP (drawn in render/heroSprite.ts). */
const flare = { until: -1 };
export const bloodFlare = (): boolean => game.atime < flare.until;

/** 饮血 so far in one cast: the cast number and what it healed (one cast heals at most `leechCap` of max HP). */
const leech = { cast: -1, got: 0 };
/** A new run (logic/flow.ts resetRun) starts the 饮血 and 血祭 bookkeeping over (hero move numbers restart at 0). */
export function resetBlood(): void { leech.cast = -1; leech.got = 0; flare.until = -1; resetDrinker(); } // 饮血者's count too (BACKLOG 135)

/** 饮血's share and cap multiplier now: 血星's `leechMul` in its state, else 1 (the fight and the skill info). */
export const leechMul = (): number => starNow()?.leechMul ?? 1;

/**
 * 饮血: a skill hit (any skill; not the attack chain, not damage over time) heals `leech` of its damage, up to the cast's cap;
 * not the 血星's own 血光 and 血星坠 (`noLeech`, SPEC M5 1b: the star strikes them, not a skill).
 */
export function leechHit(t: Mon, key: string, dmg: number, cast: number): void {
  if (skillSpec(key)?.heal) bloodSplash(t);
  const C = branchData()?.core, h = W.hero; if (!C?.leech || !h || h.dead || !isSkillKey(key) || !takesPassives(key) || starNoLeech()) return; // not another branch's (SPEC M3.6 6.)
  if (leech.cast !== cast) { leech.cast = cast; leech.got = 0; }
  const x = leechMul(); // 血星 (BACKLOG 114): the share and the cap × leechMul
  const v = Math.min(dmg * C.leech * x, h.maxHp * (C.leechCap ?? 1) * x - leech.got); if (v <= 0) return;
  leech.got += v; healHero(h, v);
  // blood-red motes fly from the struck enemy back to the hero's chest (docs/ART.md 饮血)
  const L = 0.3, z = t.z + t.h * 0.5;
  for (let i = 0; i < 3; i++) W.parts.push({ t: 'ember', x: t.x + rnd(-4, 4), y: t.y, z: z + rnd(-4, 4), vx: (h.x - t.x) / L, vy: (h.y - t.y) / L, vz: (h.z + 24 - z) / L, life: L, max: L, size: 2, col: BLOOD });
}

/** A `heal` skill (饮血突进) hit `fresh` new enemies: heal for each of them (no cap, BACKLOG 81). */
export function healHits(h: Hero, k: string, fresh: number): void {
  const s = skillSpec(k); if (!s?.heal || fresh <= 0) return;
  healHero(h, healOf(s, h) * fresh);
}
/** HP a `heal` skill (饮血突进) gives back per enemy hit at the hero's max HP now (healHits; the skill info, BACKLOG 77). */
export const healOf = (s: { heal?: number } | undefined, h: Hero): number => h.maxHp * (s?.heal ?? 0);

/** Each step: counts the time in rage (stats) and lets blood-red mist rise around the hero, thicker in the deeper tier. */
export function bloodTick(h: Hero, dt: number): void {
  const tier = rageTier(h); if (!tier) return;
  branchTally.rageT += dt; if (starNow()) awakeTally().starRageT += dt; // SPEC M5 1b: 血怒 inside 血星's state
  if (fxRandom() < (tier === 1 ? 6 : 16) * dt) {
    W.parts.push({ t: 'smoke', x: h.x + rnd(-9, 9), y: h.y + rnd(-2, 2), z: rnd(2, 26), vx: rnd(-6, 6), vz: rnd(14, 28), life: 0.9, max: 0.9, size: 2, col: fxRandom() < 0.5 ? BLOOD : WINE });
  }
}

/** Blood dots splash off an enemy struck by a `heal` skill (饮血突进, docs/ART.md). */
function bloodSplash(t: Mon): void { burst(t.x, t.y, t.z + t.h * 0.5, 5, BLOOD, 70, 0.35, 2); }

/** 血刃's own look for a skill hit (docs/ART.md 剑士分支的技能特效): 裂骨斩 cracks the ground where it lands (its light is his pose's, render/swordTrail.ts, BACKLOG 239). */
export function bloodSlash(h: Hero, k: string | null, hit: MeleeHit): void {
  if (k !== 'cleave') return;
  W.parts.push({ t: 'crack', x: h.x + h.face * (hit.box[1] - 10), y: h.y, z: 0, face: h.face, life: 0.9, max: 0.9, col: BLOOD });
}
