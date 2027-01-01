// The one place damage numbers are worked out (BACKLOG 62, SPEC M3.5 3., docs/GROWTH.md 伤害怎么算). hitTarget (combat.ts)
// only decides whether a hit lands and how the target reacts; the hero's hits, monster hits on the hero, damage-over-time
// ticks and the title demo all take their numbers from here. No random spread: the same inputs (and the same seed for
// the crit roll) give the same number.
import { flawAtk } from './thunderFlaw';
import { W, save } from './state';
import { random } from './rng';
import { heroStats } from './heroStats';
import { atkOf, defLeft, vulnOf } from './afflict';
import { rageUp, lowHpMult } from './blood';
import { execMult } from './guillotine';
import { runeUp } from './rune';
import { chainUp } from './saint';
import { heatUp } from './heat';
import { legionUp } from './machines';
import { bondUp } from './bond';
import { nearUp } from './ammo';
import { fiveUp } from './venom';
import { holyTaken, holyUp } from './holy'; import { sinsUp } from './sins'; import { nightUp } from './night';
import { takesPassives } from './branch';
import { heroMoves } from './heroClass';
import { atkType } from './classes';
import { drainStrUp } from './drain';
import { frenzyDef, frenzyUp, linkDefCut } from './frenzy';
import { possessTaken } from './possess';
import { moveOf } from './shadowCopy';
import { tombMult } from './runeSets';
import { monHit } from './level';
import { eyedUp } from './eyed';
import type { Attacker, Mon } from './types';

/** Every term of one direct hit (SPEC M3.5 3.). */
export interface DmgTerms {
  /** Skill multiplier: the hit's `mult` times the skill's own condition (裂骨斩's HP lost). */
  mult: number;
  /** Physical or magic attack of the attacker. */
  atk: number;
  /** 1 + main stat ÷ `dmg.mainDiv`. */
  main: number;
  /** Crit damage when it crits, else 1. */
  crit: number;
  /** Sum of every "deal N% more" (血怒, standing in a circle, 连斩心得, 过热, 发条军团, 双枪, poison). */
  up: number;
  /** The target's physical or magic defense (after break), and the attacker's level. */
  def: number;
  lv: number;
}

const D = () => W.D.growth.dmg;

/** 1 + main stat ÷ mainDiv. */
export const mainK = (stat: number): number => 1 + stat / D().mainDiv;
/** Defense factor: 1 − def ÷ (def + defK × attacker level). */
export const defFactor = (def: number, lv: number): number => (def <= 0 ? 1 : 1 - def / (def + D().defK * Math.max(1, lv)));

/** Direct damage = mult × attack × main × crit × (1 + up) × defense, rounded, at least 1. */
export function directDmg(x: DmgTerms): number {
  return Math.max(1, Math.round(x.mult * x.atk * x.main * x.crit * (1 + x.up) * defFactor(x.def, x.lv)));
}

/** The hero's attack for a skill of `type`: physical or magic attack (logic/heroStats.ts). */
export const heroAtkOf = (type: 'phys' | 'mag' = 'phys'): number => { const s = heroStats(); return type === 'mag' ? s.matk : s.patk; };
/** The hero's main-stat bonus for a skill of `type`: strength for physical, intelligence for magic. */
export const heroMain = (type: 'phys' | 'mag' = 'phys'): number => { const s = heroStats(); return mainK(type === 'mag' ? s.int : s.str * (1 + drainStrUp())); }; // 夺血's strength (BACKLOG 88)
/** A target's physical or magic defense: the hero's from heroStats(); a monster's from its level (BACKLOG 64; 0 when unset). */
const defOf = (t: { kind?: string; pdef?: number; mdef?: number }, mag: boolean): number => {
  if (t.kind === 'hero') { const s = heroStats(); return (mag ? s.mdef : s.pdef) * (1 - frenzyDef()); } // 暴走 lowers it (BACKLOG 90)
  return ((mag ? t.mdef : t.pdef) ?? 0) * (1 - linkDefCut(t)); // 血誓部 5 件 (BACKLOG 135): a tied enemy's goes down with the hero's
};

/** The hero's "deal more" sum against `t` with move `key`. */
export function heroUp(t: Mon | null, key: string | null | undefined): number {
  // 血怒, the circle bonus and 连斩心得 are passives: another branch's skills do not take them (SPEC M3.6 6.)
  const own = takesPassives(key);
  // 暴走 is a buff, not a passive: every skill takes it, added like the rest (BACKLOG 90)
  return (t ? vulnOf(t) : 0) + (own ? rageUp() + runeUp() + chainUp(key) + heatUp() + legionUp(key) + bondUp(key) + nearUp(t) + holyUp() + sinsUp(t) /* 罪状 (BACKLOG 322) */ + nightUp() /* 夜罚者 (BACKLOG 323) */ : 0) + frenzyUp();
}
/** … of a direct hit: 五毒 with it (BACKLOG 288), which what goes on hurting reckons tick by tick instead (logic/venom.ts fiveDot). */
const hitUp = (t: Mon, key: string | null | undefined): number => heroUp(t, key) + fiveUp(t, key);

/**
 * Physical or magic: the `type` of hero move `key` (the attack chain, a class's skill). Everyone's skills (格挡) and whatever is
 * no move (a set's, a 史诗's, a 残光's blow) go by the hero's class (BACKLOG 246).
 */
export function typeOf(key: string | null | undefined): 'phys' | 'mag' {
  const own = atkType(save.cls); if (!key) return own;
  const s = Object.hasOwn(W.D.skills, key) ? W.D.skills[key] : undefined; if (s) return (s.cls === undefined ? undefined : s.type) ?? own;
  return (heroMoves() as Record<string, { type?: 'phys' | 'mag' }>)[key]?.type ?? own;
}

/** The terms of a hero hit with multiplier `mult` from move `key` on `t`; rolls the crit (seeded); `sure`: it crits whatever comes up; `back`: a 背刺, so much more (logic/back.ts): it crits too, with the crit rate on top of the crit damage. */
export function heroTerms(t: Mon, mult: number, key: string | null | undefined, cast?: number, sure = false, back = 0, /** an arrow into the 猎物 (BACKLOG 289) */ sting = 0): DmgTerms {
  const type = typeOf(key), s = heroStats(), crit = random() < s.crit || sure || back > 0;
  // break (BACKLOG 86) takes a share off the target's defense
  // 断头台's `exec` (BACKLOG 94) is part of the skill multiplier, like 裂骨斩's HP lost
  return { ...heroBase(mult * lowHpMult(key) * execMult(t, key) * flawAtk(key) * tombMult(key, cast), type, hitUp(t, key) + back + sting), crit: crit ? s.critDmg + (back > 0 ? s.crit : 0) : 1, def: defOf(t, type === 'mag') * defLeft(t) };
}
/** The hero's terms for a hit of `type` with multiplier `mult` and "deal more" `up`: no crit, no defense yet. */
const heroBase = (mult: number, type: 'phys' | 'mag', up: number): DmgTerms => ({ mult, atk: heroAtkOf(type), main: heroMain(type), crit: 1, up, def: 0, lv: save.lv });
/**
 * The skill info's number (BACKLOG 77): the same formula as a hit on a target with no defense, without the crit. `mult`
 * already holds the skill's own condition (裂骨斩's HP lost, blood.lowHpOf); `up` is the hero's own "deal more" now.
 */
export const plainDmg = (mult: number, type: 'phys' | 'mag', up: number): number => directDmg(heroBase(mult, type, up));
/** The same, by the hero's class's attack, for a blow of `mult` that counts as move or gear `key` (BACKLOG 235): with what the hero deals more under it now, and 破绽's share on the attack chain. */
export const keyDmg = (mult: number, key: string): number => plainDmg(mult * flawAtk(key), atkType(save.cls), heroUp(null, key));

/** Whether a monster attack is magic: a boss move with `mag`, or a projectile carrying it. */
const isMag = (a: Attacker): boolean => a.mag ?? ('bid' in a && !!(a as Mon).bid ? !!moveOf(a as Mon, (a as Mon).mv)?.mag : false);

/**
 * A monster hit on the hero: monster attack, main 1, no crit, no "deal more" but 被看准's (BACKLOG 312), the hero's defense against the monster's level;
 * 降灵's 冰 (BACKLOG 91) takes its share off the multiplier.
 */
export function monTerms(a: Attacker, mult: number, t: { kind?: string; pdef?: number; mdef?: number } | null = W.hero): DmgTerms {
  return { mult: t?.kind === 'hero' ? mult * (1 - possessTaken()) * (1 - holyTaken()) /* 圣能 (BACKLOG 321) */ : mult, atk: 'bid' in a ? atkOf(a as Mon) : a.atk ?? 0, main: 1, crit: 1, up: t?.kind === 'hero' ? eyedUp() : 0, def: t ? defOf(t, isMag(a)) : 0, lv: a.lv ?? 1 };
}

const F = () => W.D.growth.faith;

/**
 * One tick of an ailment the hero puts on (BACKLOG 68, SPEC M3.5 4.), worked out once as it goes on and fixed after:
 * `mult` × attack × main-stat bonus × (1 + "deal more") × (1 + DoT power + faith × fai). No defense, no crit; at least 1.
 */
export const dotDmg = (mult: number, atk: number, main: number, up: number, dotUp: number, fai: number): number =>
  Math.max(1, Math.round(dotRaw(mult, atk, main, up, dotUp, fai)));
const dotRaw = (mult: number, atk: number, main: number, up: number, dotUp: number, fai: number): number => mult * atk * main * (1 + up) * (1 + dotUp + F().power * fai);
/** How long an ailment the hero puts on lasts: its time × (1 + faith × fai) (the elite and boss multipliers go on after). */
export const faithTime = (time: number, fai: number): number => time * (1 + F().time * fai);
/** How much stronger the hero's ailments hit with `fai` 信仰: slow's strength, poison's "deal more", break's defense cut (BACKLOG 69). */
export const faithPower = (fai: number): number => 1 + F().power * fai;

/**
 * Chance a monster hit with `hit` lands on a hero with `evade` (BACKLOG 69, SPEC M3.5 6.):
 * base + per × (hit − evade), kept within [min, max]. The hero's own hits always land.
 */
export function hitChance(hit: number, evade: number): number {
  const d = W.D.growth.dodge;
  return Math.min(d.max, Math.max(d.min, d.base + d.per * (hit - evade)));
}
/** Rolls whether monster attacker `a` (its `hit`, else from its level) misses the hero: one seeded random number. */
export function dodges(a: Attacker): boolean {
  if (a.hit === Infinity) return false; // the 转靶's sack (BACKLOG 317): nobody's luck, his shield
  return random() >= hitChance(a.hit ?? monHit(a.lv ?? 1), heroStats().evade);
}

/** The hero's tick of `mult` from move `key` on `t` (null: no target, the skill info), from the hero as they are now. */
export function heroDot(t: Mon | null, mult: number, key: string | null | undefined): number {
  const type = typeOf(key), s = heroStats();
  return dotDmg(mult, heroAtkOf(type), heroMain(type), heroUp(t, key), s.dotUp, s.fai);
}
/** The same not rounded: one of many small ones that make one number (淬毒's layers, BACKLOG 288). */
export function heroDotRaw(t: Mon | null, mult: number, key: string | null | undefined): number {
  const type = typeOf(key), s = heroStats(); return dotRaw(mult, heroAtkOf(type), heroMain(type), heroUp(t, key), s.dotUp, s.fai);
}

/**
 * 百分比掉血 (BACKLOG 68): `pct` of the target's current HP, rounded, at least 1; no defense, no crit, no "deal more".
 * `cap` (an elite or boss): at most that much (attack × main-stat bonus × `dmg.pctCap`, heroPctCap).
 */
export const pctDmg = (hp: number, pct: number, cap: number | null = null): number => {
  const v = Math.max(1, Math.round(Math.max(0, hp) * pct));
  return cap === null ? v : Math.min(v, Math.max(1, Math.round(cap)));
};
/** The most one 百分比掉血 from hero move `key` takes off an elite or boss. */
export const heroPctCap = (key: string | null | undefined): number => { const type = typeOf(key); return heroAtkOf(type) * heroMain(type) * D().pctCap; };

/** 代价 and 转嫁 (BACKLOG 68): a fixed number, no defense, no crit, no "deal more"; rounded, at least 1. */
export const fixedDmg = (v: number): number => Math.max(1, Math.round(v));
