// The hero's stats (BACKLOG 63, SPEC M3.5 2., docs/GROWTH.md 主属性 / 结果属性): the one place they are worked out.
// Class growth + branch growth + gear (slot formula × grade, fixed affixes, the weapon's enhance) → main stats → result
// stats. Combat, the town panels, the 修炼场 and the bots all read heroStats().
import { W, save, game } from './state';
import { heroLv } from './level';
import { oncePerStep, stale } from './stepMemo';
import { MAIN_STATS, SLOTS, STAT_KEYS, type Equip, type StatKey, type Slot } from './data';
import type { BagEntry } from './state';
import type { BranchId } from './data';
import { classRules } from './classRules';

export type Stats = Record<StatKey, number>;

/** Stats kept as fractions (0.05 = 5%): rounded to 0.1% on a piece; the others to whole numbers. */
const RATIO = new Set<StatKey>(['ms', 'aspd', 'cspd', 'crit', 'critDmg', 'cdr', 'range', 'dotUp', 'mpRegen']);
const ZERO = Object.fromEntries(STAT_KEYS.map((k) => [k, 0])) as Stats, zero = (): Stats => ({ ...ZERO });
/** Rounds a piece's stat: ratios (and MP regen) to 0.001, the rest to whole numbers. */
const roundStat = (k: StatKey, v: number): number => (RATIO.has(k) ? Math.round(v * 1000) / 1000 : Math.round(v));

/**
 * The level piece `q` counts as for a hero of level `lv` (BACKLOG 169, docs/CLASS.md 终章里的神器和史诗, growth.json `grow`): its
 * own, but a 神器 or 史诗 from Lv40 on the step the hero has reached (40, 45, 50) when that is higher.
 */
export function gearLv(q: Equip, lv = heroLv()): number {
  const g = W.D.growth.grow;
  return q.tier < g.grade || lv < g.from ? q.lv : Math.max(q.lv, Math.min(g.max, Math.floor(lv / g.step) * g.step));
}
/**
 * What one piece gives a hero of level `lv` (SPEC M3.5 7.): its slot's formula (a 法杖's: `staff`) at its level (`gearLv`) × its grade, then its
 * fixed affix. A ring gives only the stat its `ring` names.
 */
export function itemStats(q: Equip, lv = heroLv()): Partial<Stats> {
  const at = gearLv(q, lv), G = W.D.growth, f = G.slots[q.slot === 'weapon' && q.cls ? classRules(q.cls).row : q.slot] ?? {}, k = G.grades[q.tier] ?? 1, out: Partial<Stats> = {};
  for (const [s, ab] of Object.entries(f) as [StatKey, [number, number]][]) {
    if (q.slot === 'ring' && s !== q.ring) continue;
    out[s] = roundStat(s, (ab[0] + ab[1] * at) * k);
  }
  for (const [s, v] of Object.entries(q.affix ?? {}) as [StatKey, number][]) out[s] = roundStat(s, (out[s] ?? 0) + v);
  return out;
}

/** What the stats are worked out from: level, class, branch and the worn pieces (with the weapon's enhance level). */
/** `extra`: the 修炼场's changes (BACKLOG 67, `__game.dojo.set({ attrs })`), added like one more piece of gear. */
/** `set`: the 修炼场's 改成 for main stats (BACKLOG 72): the main stat is that number, whatever class and gear give. */
export interface StatsFrom { lv: number; cls: string; branch: BranchId | null; gear: { id: number; lv: number }[]; extra?: Partial<Stats>; set?: Partial<Record<MainStat, number>> }
export type MainStat = (typeof MAIN_STATS)[number];

/** The worn bag entries (any slot), for heroStats(). */
export function wornGear(): BagEntry[] {
  const out: BagEntry[] = [];
  for (const slot of SLOTS) { const b = save.bag[save.worn[slot]]; if (b && W.D.equipment[b.id]?.slot === slot) out.push(b); }
  return out;
}
/** The current hero: the save's level, class, branch and worn gear. */
export const fromSave = (): StatsFrom => ({ lv: heroLv(), cls: save.cls, branch: save.branch, gear: wornGear(), ...(game.dojo ? { extra: game.dojo.attrs, set: game.dojo.set } : {}) });

/** Main stats from the class alone (one with no numbers throws, it never quietly gets the 剑士's, BACKLOG 246): Lv1 base + per level, + the branch's per level (over the whole level, from Lv1). */
export function classStats(lv: number, cls: string, branch: BranchId | null): Record<(typeof MAIN_STATS)[number], number> {
  const C = W.D.growth.cls[cls]; if (!C) throw new Error(`classStats: growth.json 里没有职业 ${cls}`);
  const n = Math.max(0, lv - 1), b = branch ? C.branch[branch] : undefined;
  return Object.fromEntries(MAIN_STATS.map((k) => [k, C.base[k] + C.perLv[k] * n + (b?.[k] ?? 0) * n])) as Record<(typeof MAIN_STATS)[number], number>;
}

/**
 * Every result stat (SPEC M3.5 2.). Main stats = class + gear; HP, MP, MP regen, crit and crit damage, hit and evade from
 * the level and main stats plus gear; attack only from gear (the weapon's base × (1 + enhance × its level)); the speeds,
 * range and DoT power add up; cooldown cuts multiply, one per piece: 1 − ∏(1 − each).
 */
export const heroStats = (from?: StatsFrom): Stats => (from ? workOut(from) : mine());
/** The attack the hero's class goes by: 物理攻击, a 魔法师's 魔法攻击 (BACKLOG 246). */
export const attackNow = (): number => heroStats()[classRules().atk];
/** The hero's own: once a fixed step, frozen (BACKLOG 187). */
const mine = oncePerStep(() => workOut(fromSave()));
function workOut(from: StatsFrom): Stats {
  const G = W.D.growth, X = G.derive, gear = zero(); let keep = 1;
  for (const b of from.gear) {
    const q = W.D.equipment[b.id]; if (!q) continue;
    const s = itemStats(q, from.lv), up = q.slot === 'weapon' ? 1 + X.enhance * (b.lv || 0) : 1;
    for (const [k, v] of Object.entries(s) as [StatKey, number][]) {
      if (k === 'cdr') keep *= 1 - v;
      // enhancing scales the weapon's own attack, not an attack affix (SPEC M3.5 2.)
      else gear[k] += k === 'patk' || k === 'matk' ? (v - (q.affix?.[k] ?? 0)) * up + (q.affix?.[k] ?? 0) : v;
    }
  }
  for (const [k, v] of Object.entries(from.extra ?? {}) as [StatKey, number][]) { if (k === 'cdr') keep *= 1 - v; else gear[k] += v; }
  const c = classStats(from.lv, from.cls, from.branch), n = Math.max(0, from.lv - 1), o = zero();
  for (const k of MAIN_STATS) o[k] = from.set?.[k] ?? c[k] + gear[k];
  for (const k of STAT_KEYS) if (!(MAIN_STATS as readonly string[]).includes(k)) o[k] = gear[k];
  o.hp = Math.round(X.hp.base + X.hp.perLv * n + X.hp.str * o.str + gear.hp);
  o.mp = Math.round(X.mp.base + X.mp.perLv * n + X.mp.int * o.int + gear.mp);
  o.mpRegen = X.mpRegen.base + X.mpRegen.perLv * n + gear.mpRegen;
  o.hit = X.hit.agi * o.agi + gear.hit;
  o.evade = X.evade.agi * o.agi + gear.evade;
  o.crit = Math.min(1, X.crit.base + X.crit.agi * o.agi + gear.crit);
  o.critDmg = X.critDmg + gear.critDmg;
  o.cdr = 1 - keep;
  return o;
}

/** A slot's piece needs level `lv`: whether the hero (now) is high enough to put it on. */
export const lvFits = (q: Equip, lv = heroLv()): boolean => lv >= q.lv;

/**
 * After the gear, level or branch changed: the hero's max HP and MP follow (HP and MP stay as they are, only cut down
 * to the new maximum).
 */
export function syncHero(): void {
  stale(); // what the step has worked out so far is of the old ones (BACKLOG 187)
  const h = W.hero; if (!h) return;
  const s = heroStats();
  h.maxHp = s.hp; h.hp = Math.min(h.hp, h.maxHp);
  h.maxMp = s.mp; h.mp = Math.min(h.mp, h.maxMp);
}

/** Pieces in the bag the hero can put on now and could not at level `before` (for 有能穿的装备了。 after a level up). */
export function newlyWearable(before: number, now = heroLv()): number[] {
  const worn = new Set<number>(SLOTS.map((s: Slot) => save.worn[s]));
  return save.bag.flatMap((b, i) => { const q = W.D.equipment[b.id]; return q && !worn.has(i) && q.lv > before && q.lv <= now ? [i] : []; });
}
